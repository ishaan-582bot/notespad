"use client";

import { useRef, useState, useEffect, useCallback } from "react";

type Props = {
  src: string;
  durationSeconds?: number | null;
};

export default function VoicePlayer({ src, durationSeconds }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSeconds ?? 0);
  const [loaded, setLoaded] = useState(false);
  const animRef = useRef<number>(0);

  // Generate static waveform bars (pseudo-random from URL hash)
  const barsRef = useRef<number[]>([]);
  if (barsRef.current.length === 0) {
    let hash = 0;
    for (let i = 0; i < src.length; i++) {
      hash = (hash * 31 + src.charCodeAt(i)) & 0xffffffff;
    }
    const bars: number[] = [];
    for (let i = 0; i < 50; i++) {
      hash = (hash * 1103515245 + 12345) & 0x7fffffff;
      bars.push(0.2 + (hash % 100) / 125);
    }
    barsRef.current = bars;
  }

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;
    ctx.clearRect(0, 0, width, height);

    const bars = barsRef.current;
    const barCount = bars.length;
    const barWidth = (width / barCount) * 0.55;
    const gap = (width / barCount) * 0.45;

    const progress = totalDuration > 0 ? currentTime / totalDuration : 0;

    for (let i = 0; i < barCount; i++) {
      const barHeight = Math.max(3, bars[i] * height * 0.8);
      const x = i * (barWidth + gap) + gap / 2;
      const y = (height - barHeight) / 2;

      const barProgress = (i + 1) / barCount;
      if (barProgress <= progress) {
        ctx.fillStyle = "rgba(90, 161, 91, 0.85)";
      } else {
        ctx.fillStyle = "rgba(90, 161, 91, 0.25)";
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 2);
      ctx.fill();
    }
  }, [currentTime, totalDuration]);

  // Animation loop for updating progress
  useEffect(() => {
    if (!playing) return;
    function tick() {
      const audio = audioRef.current;
      if (audio) {
        setCurrentTime(audio.currentTime);
      }
      animRef.current = requestAnimationFrame(tick);
    }
    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, [playing]);

  // Redraw waveform when currentTime changes
  useEffect(() => {
    drawWaveform();
  }, [drawWaveform, currentTime, loaded]);

  function formatTime(s: number) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${String(sec).padStart(2, "0")}`;
  }

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play();
      setPlaying(true);
    }
  }

  function handleSeek(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !totalDuration) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = x / rect.width;
    audio.currentTime = ratio * totalDuration;
    setCurrentTime(audio.currentTime);
  }

  function handleTouchSeek(e: React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !totalDuration) return;

    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    if (!touch) return;
    const x = touch.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, x / rect.width));
    audio.currentTime = ratio * totalDuration;
    setCurrentTime(audio.currentTime);
  }

  return (
    <div className="flex items-center gap-3">
      {/* Play/Pause button */}
      <button
        type="button"
        onClick={togglePlay}
        className="h-10 w-10 shrink-0 rounded-full bg-accent/15 text-accent flex items-center justify-center hover:bg-accent/25 transition-colors"
        aria-label={playing ? "Pause" : "Play"}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 ml-0.5">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>

      {/* Waveform */}
      <div className="flex-1 h-[40px]">
        <canvas
          ref={canvasRef}
          className="w-full h-full cursor-pointer"
          style={{ display: "block" }}
          onClick={handleSeek}
          onTouchMove={handleTouchSeek}
        />
      </div>

      {/* Duration */}
      <span className="text-xs font-mono text-muted shrink-0 min-w-[60px] text-right">
        {formatTime(currentTime)} / {formatTime(totalDuration)}
      </span>

      {/* Hidden audio element */}
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={() => {
          const audio = audioRef.current;
          if (audio && audio.duration && isFinite(audio.duration)) {
            setTotalDuration(audio.duration);
          }
          setLoaded(true);
        }}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
      />
    </div>
  );
}
