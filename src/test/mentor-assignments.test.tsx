import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Incoming } from "@/components/account/Incoming";

const state = vi.hoisted(() => ({ pending: true, rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: state.rpc } }));

beforeEach(() => {
  state.pending = true;
  state.rpc.mockReset();
  state.rpc.mockImplementation(async (name: string) => {
    if (name === "answer_link_request") state.pending = false;
    return {
      error: null,
      data:
        name === "incoming_link_requests" && state.pending
          ? [
              {
                id: "assignment-1",
                name: "Test Student",
                subjects: ["Mathematics"],
                exam_year: 2027,
                created_at: "2026-12-24",
                for_mentor: true,
              },
            ]
          : [],
    };
  });
});
afterEach(cleanup);

function openAssignments() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Incoming id="mentor-1" kind="mentor" />
    </QueryClientProvider>,
  );
}

describe("mentor assignment decisions", () => {
  it("sends acceptance for the selected student and removes the answered assignment", async () => {
    openAssignments();
    fireEvent.click(await screen.findByRole("button", { name: "Accept Test Student" }));
    await waitFor(() =>
      expect(state.rpc).toHaveBeenCalledWith("answer_link_request", {
        p_id: "assignment-1",
        p_accept: true,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Accept Test Student" })).not.toBeInTheDocument(),
    );
  });

  it("requires confirmation before sending rejection for the selected student", async () => {
    openAssignments();
    fireEvent.click(await screen.findByRole("button", { name: /^Reject$/ }));
    expect(state.rpc).not.toHaveBeenCalledWith("answer_link_request", expect.anything());
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Reject$/ }));
    await waitFor(() =>
      expect(state.rpc).toHaveBeenCalledWith("answer_link_request", {
        p_id: "assignment-1",
        p_accept: false,
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Accept Test Student" })).not.toBeInTheDocument(),
    );
  });
});
