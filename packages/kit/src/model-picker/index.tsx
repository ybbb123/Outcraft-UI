"use client";
import { Select, type SelectGroup } from "../select";
import "./style.css";

export interface Model {
  id: string;
  name: string;
  provider: string;
  /** e.g. "Fast", "Reasoning", "Vision". */
  tags?: string[];
  /** Context window in tokens. */
  context?: number;
  disabled?: boolean;
}

export interface ModelPickerProps {
  models: Model[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  size?: "sm" | "md";
  className?: string;
}

const k = (n: number) => (n >= 1_000_000 ? `${n / 1_000_000}M` : `${Math.round(n / 1000)}K`);
const mark = (provider: string) => <span className="oc-model__mark" aria-hidden="true" data-provider={provider.toLowerCase()}>{provider[0]}</span>;

/** Model switcher grouped by provider, with capabilities and context size in each row. Built on Select, so it keeps every keyboard behaviour. */
export function ModelPicker({ models, value, defaultValue, onValueChange, size = "sm", className }: ModelPickerProps) {
  const providers = [...new Set(models.map(m => m.provider))];
  const groups: SelectGroup[] = providers.map(p => ({
    label: p,
    options: models.filter(m => m.provider === p).map(m => ({
      value: m.id,
      label: m.name,
      description: [...(m.tags ?? []), m.context ? `${k(m.context)} context` : null].filter(Boolean).join(" · ") || undefined,
      icon: mark(m.provider),
      disabled: m.disabled,
    })),
  }));
  return <Select aria-label="Model" options={groups} value={value} defaultValue={defaultValue ?? models[0]?.id} onValueChange={onValueChange} size={size} className={["oc-model", className].filter(Boolean).join(" ")} />;
}
export default ModelPicker;
