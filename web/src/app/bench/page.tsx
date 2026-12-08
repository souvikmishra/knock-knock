import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bench } from "./_components/bench";

export const metadata: Metadata = {
  title: "Asset bench · Knock Knock",
  description: "Turn, take apart and tweak the Knock Knock house and street assets.",
  robots: { index: false },
};

// A dev tool: the asset bench is never part of a production build.
export default function BenchPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Bench />;
}
