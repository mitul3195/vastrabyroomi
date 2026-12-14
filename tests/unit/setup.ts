import { vi } from "vitest";

// `server-only` throws outside a React Server Component bundle; neutralise it for unit tests.
vi.mock("server-only", () => ({}));
