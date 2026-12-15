"use client";

import { useEffect, useState } from "react";

// Date and greeting use the viewer's clock and time zone, so they render after mount.
export function TodayLabel() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    setLabel(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
  }, []);
  return <>{label}</>;
}

export function Greeting({ name }: { name: string }) {
  const [part, setPart] = useState("Welcome back");
  useEffect(() => {
    const hour = new Date().getHours();
    setPart(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
  }, []);
  return (
    <>
      {part}, {name}
    </>
  );
}
