"use client";

import { AnimatePresence, motion, useIsPresent, useReducedMotion, type Transition } from "motion/react";
import { useId, type ReactNode, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DOOR_COLOUR, PART, ROOF, WALL, type Asset, type Control, type Opt } from "../_lib/bench-data";
import type { DoorKit, Spec } from "../_lib/kit-types";

const UI_EASE = [0.23, 1, 0.32, 1] as const;
const WHOLE_HOUSE: Control[] = [ROOF, ...WALL, DOOR_COLOUR];

export interface InspectorProps {
  asset: Asset;
  spec: Spec | null;
  st: Record<string, unknown>;
  sel: string | null;
  SW: DoorKit["SW"];
  /** The notes on this asset, by part ("whole" for the asset itself). */
  notes: Record<string, string> | undefined;
  onChange(path: string, val: unknown): void;
  onNote(part: string, text: string): void;
  onDone(): void;
}

const getp = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], o);

// What's picked, with its options, swatches and a note. The content cross-fades as the selection changes.
export function Inspector(props: InspectorProps) {
  const { asset, sel } = props;
  const reduce = useReducedMotion();
  const t = reduce ? { duration: 0 } : { duration: 0.18, ease: UI_EASE };
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="relative px-5 pt-5 pb-6">
        <AnimatePresence mode="popLayout" initial={false}>
          <Pane key={asset.id + ":" + (sel ?? "")} transition={t}>
            <Content {...props} />
          </Pane>
        </AnimatePresence>
      </div>
    </ScrollArea>
  );
}

// The content leaving is inert: it can't be clicked or read while it fades.
function Pane({ ref, transition, children }: { ref?: Ref<HTMLDivElement>; transition: Transition; children: ReactNode }) {
  const present = useIsPresent();
  return (
    <motion.div
      ref={ref}
      inert={!present}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={transition}
    >
      {children}
    </motion.div>
  );
}

function Content({ asset, spec, st, sel, SW, notes, onChange, onNote, onDone }: InspectorProps) {
  const fields = (ctl: Control[]) => ctl.map((c) => <Field key={c[0] + c[1]} control={c} spec={spec} st={st} SW={SW} onChange={onChange} />);
  const note = (part: string) => <NoteField part={part} kind={asset.kind} text={notes?.[part] ?? ""} onNote={onNote} />;

  if (asset.kind === "furniture")
    return (
      <>
        <Title>{asset.name}</Title>
        <About>A street piece. Its parts and colours aren&apos;t adjustable yet; leave a note and I&apos;ll change it.</About>
        {note("whole")}
      </>
    );
  if (!sel)
    return (
      <>
        <Title>{asset.name}</Title>
        <About>Pick a part on the model or in the list to see and change it.</About>
        <p className="m-0 text-sm text-muted-foreground text-pretty">
          Try <Kbd>E</Kbd> to take it apart, then click a label. <Kbd>I</Kbd> isolates the selected part.
        </p>
        {asset.kind === "house" && (
          <>
            <Separator className="my-5" />
            <h3 className="m-0 mb-4 text-sm font-medium text-balance">Whole house</h3>
            {fields(WHOLE_HOUSE)}
          </>
        )}
        <Separator className="my-5" />
        {note("whole")}
      </>
    );
  const [name, about, ctl] = PART[sel] ?? [sel, "", []];
  return (
    <>
      <Title>{name}</Title>
      <About>{about}</About>
      {fields(ctl)}
      <Separator className="my-5" />
      {note(sel)}
      <Button variant="outline" className="mt-1 h-8 rounded-[6px] px-3 text-[13px]" onClick={onDone}>
        Done
      </Button>
    </>
  );
}

const Title = ({ children }: { children: ReactNode }) => <h2 className="m-0 mb-1 text-lg leading-snug font-semibold tracking-tight text-balance">{children}</h2>;
const About = ({ children }: { children: ReactNode }) => <p className="m-0 mb-5 text-sm text-muted-foreground text-pretty">{children}</p>;
const LABEL = "mb-2 block text-[13px] font-medium text-muted-foreground";

interface FieldProps { control: Control; spec: Spec | null; st: Record<string, unknown>; SW: DoorKit["SW"]; onChange(path: string, val: unknown): void }

// Each chip and swatch carries data-field (its spec path) and data-value (the swatch key, the option's string value or
// its JSON), so the film and the tests can aim at one without leaning on its label.
function Field({ control: [path, name, c], spec, st, SW, onChange }: FieldProps) {
  const id = useId();
  const v = path.startsWith("@") ? (st[path.slice(1)] ?? 0) : getp(spec, path);

  if (c.type === "text")
    return (
      <div className="mb-4">
        <label htmlFor={id} className={LABEL}>{name}</label>
        <Input
          id={id}
          value={String(v ?? "")}
          maxLength={10}
          autoComplete="off"
          spellCheck={false}
          className="h-8 rounded-[6px] text-sm"
          onChange={(e) => onChange(path, e.target.value)}
        />
      </div>
    );

  if (c.type === "swatch")
    return (
      <div className="mb-4">
        <span id={id} className={LABEL}>{name}</span>
        <ToggleGroup
          aria-labelledby={id}
          value={typeof v === "string" ? [v] : []}
          onValueChange={(vs) => vs[0] && onChange(path, vs[0])}
          spacing={2}
          className="w-full flex-wrap"
        >
          {Object.entries(SW[c.set] ?? {}).map(([key, hex]) => (
            <ToggleGroupItem
              key={key}
              value={key}
              aria-label={key}
              title={key}
              data-field={path}
              data-value={key}
              style={{ background: hex }}
              className="size-7 min-w-0 rounded-full p-0 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-shadow duration-150 aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 aria-pressed:ring-offset-background focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
            />
          ))}
        </ToggleGroup>
      </div>
    );

  // the option that matches (a missing on/off flag reads as off)
  const on = c.options.find(([val]) => (v ?? (val === false ? false : undefined)) === val);
  return (
    <div className="mb-4">
      <span id={id} className={LABEL}>{name}</span>
      <ToggleGroup
        aria-labelledby={id}
        value={on ? [key(on)] : []}
        onValueChange={(vs) => vs[0] && onChange(path, JSON.parse(vs[0]))}
        spacing={2}
        className="w-full flex-wrap"
      >
        {c.options.map((o) => (
          <ToggleGroupItem
            key={key(o)}
            value={key(o)}
            data-field={path}
            data-value={typeof o[0] === "string" ? o[0] : key(o)}
            className="h-7 min-w-0 rounded-[6px] border border-border bg-background px-3 text-[13px] font-medium transition-colors duration-150 hover:bg-muted aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background motion-reduce:transition-none"
          >
            {o[1]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
const key = (o: Opt) => JSON.stringify(o[0]);

function NoteField({ part, kind, text, onNote }: { part: string; kind: Asset["kind"]; text: string; onNote(part: string, text: string): void }) {
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className={LABEL}>
        {part === "whole" ? `Note on the whole ${kind === "furniture" ? "piece" : "asset"}` : "Note"}
      </label>
      <Textarea
        id={id}
        value={text}
        placeholder="What should change? e.g. chimney too tall, cat reads as a blob"
        aria-describedby={id + "-hint"}
        className="min-h-21 resize-y rounded-[6px] text-sm"
        onChange={(e) => onNote(part, e.target.value)}
      />
      <p id={id + "-hint"} className="m-0 mt-2 text-[13px] text-muted-foreground text-pretty">Saved as you type. Copy changes takes every note.</p>
    </div>
  );
}
