"use client";

import { useRef, useState, useEffect, useCallback } from "react";

type Props = {
  onRecordingComplete: (blob: Blob, durationSeconds: number) => void | Promise<void>;
  disabled?: boolean;
};

export default function VoiceRecorder({ onRecordingComplete, disabled }: Props) {
  const [recording, setRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  // Draw waveform visualization
  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
      if (!analyser || !canvas || !ctx) return;
      animFrameRef.current = requestAnimationFrame(draw);

      analyser.getByteTimeDomainData(dataArray);

      // Handle canvas DPI scaling
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;

      // Clear with transparent
      ctx.clearRect(0, 0, width, height);

      // Background glow
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, "rgba(90, 161, 91, 0.05)");
      gradient.addColorStop(0.5, "rgba(90, 161, 91, 0.12)");
      gradient.addColorStop(1, "rgba(90, 161, 91, 0.05)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);

      // Draw waveform bars
      const barCount = 60;
      const barWidth = (width / barCount) * 0.6;
      const gap = (width / barCount) * 0.4;
      const step = Math.floor(bufferLength / barCount);

      for (let i = 0; i < barCount; i++) {
        const dataIndex = i * step;
        const value = dataArray[dataIndex] / 128.0;
        const barHeight = Math.max(3, (value - 0.5) * height * 1.5);

        const x = i * (barWidth + gap) + gap / 2;
        const y = (height - barHeight) / 2;

        // Color based on intensity
        const intensity = Math.abs(value - 1);
        const alpha = 0.4 + intensity * 0.6;
        ctx.fillStyle = `rgba(90, 161, 91, ${alpha})`;

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }
    }

    draw();
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
  }, []);

  async function startRecording() {
    setPermissionError(null);
    setDuration(0);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Set up audio analysis for waveform
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Determine supported MIME type
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const finalDuration = (Date.now() - startTimeRef.current) / 1000;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size > 0) {
          void onRecordingComplete(blob, Math.round(finalDuration * 10) / 10);
        }
        audioCtx.close();
      };

      startTimeRef.current = Date.now();
      recorder.start(250); // Collect data every 250ms
      setRecording(true);

      // Duration timer
      timerRef.current = setInterval(() => {
        setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 500);

      // Start waveform animation
      drawWaveform();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Microphone permission denied";
      setPermissionError(msg);
    }
  }

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function formatTime(s: number) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
  }

  return (
    <div className="rounded-3xl border border-foreground/10 bg-background/70 p-5">
      <div className="flex items-center gap-4 mb-4">
        <h2 className="font-serif text-xl flex-1">Record</h2>
        {recording && (
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-mono font-medium text-red-600 dark:text-red-400">
              {formatTime(duration)}
            </span>
          </div>
        )}
      </div>

      {/* Waveform canvas */}
      <div
        className={[
          "h-[100px] rounded-2xl border border-foreground/10 bg-background/60 overflow-hidden transition-opacity mb-4",
          recording ? "opacity-100" : "opacity-40",
        ].join(" ")}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-full"
          style={{ display: "block" }}
        />
      </div>

      {permissionError && (
        <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {permissionError}
        </div>
      )}

      <div className="flex items-center gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={disabled}
            className="h-[48px] rounded-2xl bg-accent text-background px-6 font-medium text-sm transition-all hover:opacity-95 disabled:opacity-60 flex items-center gap-2"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M12 14a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v4a4 4 0 0 0 4 4Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <path d="M12 19v2" />
            </svg>
            Start Recording
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="h-[48px] rounded-2xl bg-red-600 text-white px-6 font-medium text-sm transition-all hover:bg-red-700 flex items-center gap-2"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
            Stop Recording
          </button>
        )}

        {recording && (
          <span className="text-xs text-muted">
            Recording in progress…
          </span>
        )}
      </div>
    </div>
  );
}
