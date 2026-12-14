"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

/** Submit button that asks for confirmation first (used for destructive admin actions). */
export function ConfirmSubmit({
  message,
  ...props
}: ComponentProps<typeof Button> & { message: string }) {
  return (
    <Button
      type="submit"
      {...props}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
        props.onClick?.(e);
      }}
    />
  );
}
