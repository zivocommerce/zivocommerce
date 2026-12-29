import { Box, TextField, IconButton, Typography, Button } from "@mui/material";
import { Add, Delete } from "@mui/icons-material";
import type { ReactNode } from "react";

interface KeyValuePair {
  key: string;
  value: string;
}

interface KeyValueInputProps {
  label: string;
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  /** Optional control beside the label (e.g. per-field locale tabs). */
  labelEnd?: ReactNode;
}

export default function KeyValueInput({
  label,
  value,
  onChange,
  labelEnd,
}: KeyValueInputProps) {
  const pairs: KeyValuePair[] = Object.entries(value)
    .filter(([key]) => !key.startsWith("__empty_"))
    .map(([key, val]) => ({
      key,
      value: val,
    }));

  // Append blank rows for in-progress empty keys
  const emptyCount = Object.keys(value).filter((k) =>
    k.startsWith("__empty_"),
  ).length;
  for (let i = 0; i < emptyCount; i++) {
    pairs.push({ key: "", value: "" });
  }

  const handleAdd = () => {
    const newPairs = [...pairs, { key: "", value: "" }];
    updateValue(newPairs);
  };

  const handleRemove = (index: number) => {
    const newPairs = pairs.filter((_, i) => i !== index);
    updateValue(newPairs);
  };

  const handleKeyChange = (index: number, newKey: string) => {
    const newPairs = [...pairs];
    newPairs[index].key = newKey;
    updateValue(newPairs);
  };

  const handleValueChange = (index: number, newValue: string) => {
    const newPairs = [...pairs];
    newPairs[index].value = newValue;
    updateValue(newPairs);
  };

  const updateValue = (newPairs: KeyValuePair[]) => {
    const newValue: Record<string, string> = {};
    newPairs.forEach((p, index) => {
      if (p.key) {
        newValue[p.key] = p.value;
      } else {
        newValue[`__empty_${index}`] = "";
      }
    });
    onChange(newValue);
  };

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
          mb: 1,
        }}
      >
        <Typography variant="subtitle2">{label}</Typography>
        {labelEnd}
      </Box>
      {pairs.map((pair, index) => (
        <Box
          key={index}
          sx={{ display: "flex", alignItems: "flex-end", gap: 1, mb: 1 }}
        >
          <TextField
            label="Key"
            value={pair.key}
            onChange={(e) => handleKeyChange(index, e.target.value)}
            size="small"
            sx={{ flex: 1 }}
          />
          <TextField
            label="Value"
            value={pair.value}
            onChange={(e) => handleValueChange(index, e.target.value)}
            size="small"
            sx={{ flex: 1 }}
          />
          <IconButton
            size="small"
            color="error"
            onClick={() => handleRemove(index)}
            sx={{ flexShrink: 0, width: 32, height: 32 }}
          >
            <Delete />
          </IconButton>
        </Box>
      ))}
      <Button
        type="button"
        startIcon={<Add />}
        onClick={handleAdd}
        size="small"
        variant="outlined"
      >
        Add {label}
      </Button>
    </Box>
  );
}
