"use client";

import { Box, Typography } from "@mui/material";
import AdminRichTextShell from "@/components/admin/AdminRichTextShell";

type Props = {
  content: string;
  onChange: (value: string) => void;
  onUploadImage: (file: File) => Promise<string>;
  labels: {
    content: string;
    edit: string;
    html: string;
    htmlHint: string;
    preview: string;
    previewHint: string;
  };
  language?: string;
};

export default function AdminBlogContentEditor({
  content,
  onChange,
  onUploadImage,
  labels,
  language,
}: Props) {
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        {labels.content}
      </Typography>
      <AdminRichTextShell
        content={content}
        onChange={onChange}
        onUploadImage={onUploadImage}
        labels={labels}
        language={language}
        height={400}
      />
    </Box>
  );
}
