"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { applyAdminAction, type AdminAction } from "@/server/admin/orders";
import { requireAdmin, signInAdmin, signOutAdmin } from "@/server/auth/admin";
import { CATALOG_TAGS } from "@/server/catalog";
import { getRepositories } from "@/server/repositories";
import { rateLimitByIp, retryMessage } from "@/server/security/rate-limit";

// ---------- Auth ----------
export type LoginState = { message?: string; email?: string };

const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const parsed = loginSchema.safeParse({ email, password: String(formData.get("password") ?? "") });
  if (!parsed.success) return { email, message: parsed.error.issues[0]?.message };
  const limit = await rateLimitByIp("adminLogin");
  if (!limit.ok) return { email, message: retryMessage(limit) };
  const res = await signInAdmin(parsed.data.email, parsed.data.password);
  if (!res.ok) return { email, message: res.message };
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await signOutAdmin();
  redirect("/admin/login");
}

// ---------- Orders ----------
export type OrderActionState = { ok?: boolean; message?: string; warnings?: string[] };

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mark_paid") }),
  z.object({ type: z.literal("mark_packed") }),
  z.object({
    type: z.literal("mark_shipped"),
    courier: z.string().trim().min(2, "Enter the courier name").max(64),
    trackingNumber: z.string().trim().min(3, "Enter the tracking number").max(64),
  }),
  z.object({ type: z.literal("mark_delivered") }),
  z.object({
    type: z.literal("cancel"),
    reason: z.string().trim().min(3, "Enter a reason").max(500),
  }),
  z.object({ type: z.literal("regenerate_receipt") }),
]);

export async function orderAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const parsed = actionSchema.safeParse(Object.fromEntries(formData));
  if (!id || !parsed.success) {
    return {
      ok: false,
      message: parsed.success ? "Missing order." : parsed.error.issues[0]?.message,
    };
  }
  const result = await applyAdminAction(admin, id, parsed.data as AdminAction, {
    onCatalogChange: () => revalidateTag(CATALOG_TAGS.products, "max"),
  });
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin");
  if (!result.ok) return { ok: false, message: result.message };
  return { ok: true, message: "Order updated.", warnings: result.warnings };
}

// ---------- Inquiries ----------
export async function resolveInquiryAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const reopen = formData.get("reopen") === "1";
  if (!id) return;
  const repos = getRepositories();
  await repos.inquiries.update(
    id,
    reopen
      ? { status: "open", resolvedBy: undefined, resolvedAt: undefined }
      : { status: "resolved", resolvedBy: admin.id, resolvedAt: new Date().toISOString() },
  );
  await repos.auditLog.append({
    adminId: admin.id,
    action: reopen ? "reopen_inquiry" : "resolve_inquiry",
    entity: "inquiry",
    entityId: id,
  });
  revalidatePath("/admin/inquiries");
}
