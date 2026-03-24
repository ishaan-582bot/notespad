"use client";

import type { Editor } from "@tiptap/react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import { useEffect } from "react";

type ReadOnlyTipTapProps = {
  docJson: unknown;
};

export default function ReadOnlyTipTap({ docJson }: ReadOnlyTipTapProps) {
  const editor = useEditor({
    editable: false,
    extensions: [
      StarterKit.configure({}),
      Heading.configure({ levels: [1, 2, 3] }),
      TaskList,
      TaskItem,
      Image.configure({
        HTMLAttributes: {
          class: "rounded-xl border border-foreground/10 my-4 max-w-full h-auto",
        },
      }),
    ],
    editorProps: {
      attributes: {
        class: "w-full outline-none prose prose-sm max-w-none focus:outline-none",
      },
    },
  });

  useEffect(() => {
    if (!editor || !docJson) return;
    editor.commands.setContent(
      docJson as unknown as Parameters<typeof editor.commands.setContent>[0],
    );
  }, [docJson, editor]);

  return <EditorContent editor={editor as Editor | null} />;
}

