"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import {
  BORDER_WIDTH_MAX,
  BORDER_WIDTH_MIN,
  COLOR_CONTROLS,
  DEFAULT_THEME_CHOICE,
  FONT_OPTIONS,
  RADIUS_MAX,
  RADIUS_MIN,
  SCALE_CONTROLS,
  THEME_PRESETS,
  THEME_STUDIO_STORAGE_KEY,
  TITLE_SCALE_MAX,
  TITLE_SCALE_MIN,
  TRACKING_MAX,
  TRACKING_MIN,
  applyThemeChoice,
  clearThemeChoice,
  suspendPublishedTheme,
  colorsFromPreset,
  formatThemeChoice,
  normalizeThemeChoice,
  parseThemeChoice,
  writeThemeChoice,
  type FontId,
  type ThemeChoice,
  type ThemePresetId,
} from "@/lib/theme/themePresets";

export default function ThemeStudio({
  visible = false,
  published = null,
}: {
  /** Palette picker stays in the repo. Mount with visible to show it. */
  visible?: boolean;
  /** Live theme. Used when this tab has no preview yet. */
  published?: ThemeChoice | null;
}) {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const publishedRef = useRef(published);
  publishedRef.current = published;
  const [open, setOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [choice, setChoice] = useState<ThemeChoice>(DEFAULT_THEME_CHOICE);
  const [configDraft, setConfigDraft] = useState("");
  const [configNote, setConfigNote] = useState("");

  useLayoutEffect(() => {
    if (!visible) {
      setHydrated(false);
      return;
    }
    let next = publishedRef.current ?? DEFAULT_THEME_CHOICE;
    try {
      const raw = sessionStorage.getItem(THEME_STUDIO_STORAGE_KEY);
      if (raw) next = normalizeThemeChoice(JSON.parse(raw)) ?? next;
    } catch {
      // Keep the published theme when the stored preview cannot be read.
    }
    setChoice(next);
    setHydrated(true);
  }, [visible]);

  useLayoutEffect(() => {
    if (!visible || !hydrated) return;
    suspendPublishedTheme(true);
    applyThemeChoice(choice);
    writeThemeChoice(choice);
    setConfigDraft(formatThemeChoice(choice));
    return () => {
      clearThemeChoice();
      suspendPublishedTheme(false);
    };
  }, [visible, hydrated, choice]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const update = (patch: Partial<ThemeChoice>) => {
    setChoice((current) => ({ ...current, ...patch }));
  };

  if (!visible) return null;

  const active = THEME_PRESETS.find((preset) => preset.id === choice.presetId);

  return (
    <div className="zivo-look-atelier" ref={rootRef}>
      {open ? (
        <section className="zivo-look-atelier-pane" aria-labelledby={titleId}>
          <h2 id={titleId} className="zivo-look-atelier-headingtext">
            配色风格
          </h2>
          <p className="zivo-look-atelier-remark">
            只保存在这个标签页。每个颜色和字号角色都能单独改。
          </p>
          <fieldset className="zivo-look-atelier-cluster">
            <legend>字体</legend>
            <p className="zivo-look-atelier-remark">
              系统自带的字，不下载字体文件。
            </p>
            {(
              [
                ["fontBody", "正文字体"],
                ["fontTitle", "标题字体"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="zivo-look-atelier-slot">
                <span>{label}</span>
                <select
                  className="zivo-look-atelier-choose"
                  value={choice[key]}
                  onChange={(event) =>
                    update({ [key]: event.target.value as FontId })
                  }
                >
                  {FONT_OPTIONS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
          <label className="zivo-look-atelier-slot">
            <span className="zivo-look-atelier-choose-caption">
              <span
                className="zivo-look-atelier-chipcolor"
                style={{
                  background: `linear-gradient(135deg, ${active?.swatch[0]} 50%, ${active?.swatch[1]} 50%)`,
                }}
              />
              配色
            </span>
            <select
              className="zivo-look-atelier-choose"
              value={choice.presetId}
              onChange={(event) => {
                const presetId = event.target.value as ThemePresetId;
                update({ presetId, colors: colorsFromPreset(presetId) });
              }}
            >
              {THEME_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="zivo-look-atelier-cluster">
            <legend>颜色</legend>
            <div className="zivo-look-atelier-hues">
              {COLOR_CONTROLS.map((control) => (
                <label key={control.key} className="zivo-look-atelier-hue">
                  <input
                    type="color"
                    aria-label={control.label}
                    value={choice.colors[control.key]}
                    onChange={(event) =>
                      update({
                        colors: {
                          ...choice.colors,
                          [control.key]: event.target.value,
                        },
                      })
                    }
                  />
                  <span>{control.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="zivo-look-atelier-cluster">
            <legend>字号</legend>
            {SCALE_CONTROLS.map((control) => (
              <label key={control.key} className="zivo-look-atelier-slot">
                <span>
                  {control.label} {Math.round(choice.scales[control.key] * 100)}
                  %
                </span>
                <input
                  type="range"
                  min={TITLE_SCALE_MIN}
                  max={TITLE_SCALE_MAX}
                  step={0.05}
                  value={choice.scales[control.key]}
                  onChange={(event) =>
                    update({
                      scales: {
                        ...choice.scales,
                        [control.key]: Number(event.target.value),
                      },
                    })
                  }
                />
              </label>
            ))}
          </fieldset>
          <fieldset className="zivo-look-atelier-cluster">
            <legend>间距</legend>
            <label className="zivo-look-atelier-slot">
              <span>行距 {Math.round(choice.leading * 100)}%</span>
              <input
                type="range"
                min={TITLE_SCALE_MIN}
                max={TITLE_SCALE_MAX}
                step={0.05}
                value={choice.leading}
                onChange={(event) =>
                  update({ leading: Number(event.target.value) })
                }
              />
            </label>
            <label className="zivo-look-atelier-slot">
              <span>间距 {Math.round(choice.space * 100)}%</span>
              <input
                type="range"
                min={TITLE_SCALE_MIN}
                max={TITLE_SCALE_MAX}
                step={0.05}
                value={choice.space}
                onChange={(event) =>
                  update({ space: Number(event.target.value) })
                }
              />
            </label>
            <label className="zivo-look-atelier-slot">
              <span>边框粗细 {choice.borderWidth}px</span>
              <input
                type="range"
                min={BORDER_WIDTH_MIN}
                max={BORDER_WIDTH_MAX}
                step={1}
                value={choice.borderWidth}
                onChange={(event) =>
                  update({ borderWidth: Number(event.target.value) })
                }
              />
            </label>
            <label className="zivo-look-atelier-slot">
              <span>圆角 {choice.radius}px</span>
              <input
                type="range"
                min={RADIUS_MIN}
                max={RADIUS_MAX}
                step={1}
                value={choice.radius}
                onChange={(event) =>
                  update({ radius: Number(event.target.value) })
                }
              />
            </label>
            <label className="zivo-look-atelier-slot">
              <span>字距 {choice.tracking.toFixed(2)}em</span>
              <input
                type="range"
                min={TRACKING_MIN}
                max={TRACKING_MAX}
                step={0.01}
                value={choice.tracking}
                onChange={(event) =>
                  update({ tracking: Number(event.target.value) })
                }
              />
            </label>
          </fieldset>
          <button
            type="button"
            className="zivo-look-atelier-redo"
            onClick={() => setChoice(DEFAULT_THEME_CHOICE)}
          >
            恢复默认
          </button>
          <div className="zivo-look-atelier-setup">
            <div className="zivo-look-atelier-setup-acts">
              <button
                type="button"
                onClick={() => {
                  const text = formatThemeChoice(choice);
                  setConfigDraft(text);
                  void navigator.clipboard.writeText(text).then(
                    () => setConfigNote("已复制，可以直接贴过来。"),
                    () => setConfigNote("请选中下面的文字复制。"),
                  );
                }}
              >
                复制配置
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = parseThemeChoice(configDraft);
                  if (!next) {
                    setConfigNote("没认出这份配置。");
                    return;
                  }
                  setChoice(next);
                  setConfigNote("已套用。");
                }}
              >
                套用配置
              </button>
            </div>
            <textarea
              aria-label="当前配置"
              value={configDraft}
              spellCheck={false}
              onChange={(event) => {
                setConfigDraft(event.target.value);
                setConfigNote("");
              }}
            />
            <p className="zivo-look-atelier-setup-remark">
              {configNote || "这是当前配置，复制后可以直接贴过来。"}
            </p>
          </div>
        </section>
      ) : null}
      <button
        type="button"
        className="zivo-look-atelier-flip"
        aria-label="调整配色"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <PaletteOutlinedIcon />
      </button>
    </div>
  );
}
