"use client";

import { Box, Button, IconButton, Typography } from "@mui/material";
import { CloudUpload, Delete } from "@mui/icons-material";
import { useTranslations } from "next-intl";

interface ProductImagesProps {
  imagePreviews: string[];
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: (index: number) => void;
}

export default function ProductImages({
  imagePreviews,
  onImageChange,
  onRemoveImage,
}: ProductImagesProps) {
  const t = useTranslations("admin");

  return (
    <Box>
      <Typography variant="subtitle2" color="text.secondary" gutterBottom>
        {t("products.productImages")}
      </Typography>
      <Button component="label" variant="outlined" startIcon={<CloudUpload />}>
        {t("products.uploadImages")}
        <input
          type="file"
          hidden
          accept="image/*"
          multiple
          onChange={onImageChange}
        />
      </Button>
      {imagePreviews.length > 0 && (
        <Box sx={{ display: "flex", gap: 1, mt: 2, flexWrap: "wrap" }}>
          {imagePreviews.map((preview, index) => (
            <Box key={`${preview}-${index}`} sx={{ position: "relative" }}>
              <Box
                component="img"
                src={preview}
                alt=""
                sx={{
                  width: 80,
                  height: 80,
                  objectFit: "cover",
                  borderRadius: 1,
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: "grey.100",
                  display: "block",
                }}
              />
              <IconButton
                size="small"
                sx={{
                  position: "absolute",
                  top: -8,
                  right: -8,
                  bgcolor: "background.paper",
                }}
                onClick={() => onRemoveImage(index)}
              >
                <Delete fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
