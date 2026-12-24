import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClassForm } from "@/components/live/ClassForm";
import { QuizForm } from "@/components/live/QuizForm";

const state = vi.hoisted(() => ({ call: vi.fn(), saved: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/lib/live/api", () => ({
  call: state.call,
  useAction: () => ({
    busy: false,
    error: "",
    setError: vi.fn(),
    run: async (work: () => Promise<string>) => ({ value: await work() }),
  }),
}));
vi.mock("@/components/study/use-bank", () => ({
  useBank: () => ({ bank: {}, failed: false, retry: vi.fn() }),
}));
vi.mock("@/components/study/StudyPage", () => ({ Loading: () => null }));
beforeEach(() => {
  state.call.mockReset();
  state.saved.mockReset();
  state.call.mockResolvedValue("saved-id");
});
afterEach(cleanup);
const people = { students: [], mentors: [] };

function chooseOther() {
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Other" } });
  fireEvent.change(screen.getByLabelText("Write the subject"), {
    target: { value: "Creative writing" },
  });
}

describe("host scheduling", () => {
  it("lets hosts choose a subject even when it has no practice question bank", async () => {
    render(
      <ClassForm
        admin={false}
        people={people}
        quizzes={[]}
        old={null}
        start={{}}
        onSaved={state.saved}
      />,
    );
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Geography" } });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Geography workshop" } });
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Other" } });
    fireEvent.change(screen.getByLabelText("Write the topic"), { target: { value: "Rivers" } });
    fireEvent.change(screen.getByLabelText(/Short description/), {
      target: { value: "Learn about the world's rivers." },
    });
    fireEvent.change(screen.getByLabelText(/Date and time/), {
      target: { value: "2027-01-01T10:00" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Schedule and tell students" }).closest("form")!,
    );
    await waitFor(() => expect(state.saved).toHaveBeenCalledWith("saved-id"));
    expect(state.call).toHaveBeenCalledWith(
      "save_class",
      expect.objectContaining({ p: expect.objectContaining({ subject: "Geography" }) }),
    );
  });
  it("submits a mentor class with a custom subject, past date and no meeting link", async () => {
    render(
      <ClassForm
        admin={false}
        people={people}
        quizzes={[]}
        old={null}
        start={{}}
        onSaved={state.saved}
      />,
    );
    chooseOther();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Writing workshop" } });
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Other" } });
    fireEvent.change(screen.getByLabelText("Write the topic"), {
      target: { value: "Storytelling" },
    });
    fireEvent.change(screen.getByLabelText(/Short description/), {
      target: { value: "Learn to write a short story." },
    });
    fireEvent.change(screen.getByLabelText(/Date and time/), {
      target: { value: "2020-01-01T10:00" },
    });
    fireEvent.submit(
      screen.getByRole("button", { name: "Schedule and tell students" }).closest("form")!,
    );
    await waitFor(() => expect(state.saved).toHaveBeenCalledWith("saved-id"));
    expect(state.call).toHaveBeenCalledWith(
      "save_class",
      expect.objectContaining({
        p: expect.objectContaining({
          subject: "Creative writing",
          topic: "Storytelling",
          starts_at: "2020-01-01T09:00:00.000Z",
          meeting_url: "",
          audience: "mentees",
        }),
      }),
    );
  });

  it("submits a quiz with an Other subject and a host-written question and topic", async () => {
    render(<QuizForm admin={false} people={people} old={null} mode="new" onSaved={state.saved} />);
    chooseOther();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Writing quiz" } });
    fireEvent.change(screen.getByLabelText(/Opens/), { target: { value: "2026-12-24T10:00" } });
    fireEvent.change(screen.getByLabelText(/Closes/), { target: { value: "2026-12-25T10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Write my own question" }));
    fireEvent.change(screen.getByLabelText("Topic"), { target: { value: "Other" } });
    fireEvent.change(screen.getByLabelText("Write the topic"), {
      target: { value: "Storytelling" },
    });
    fireEvent.change(screen.getByLabelText("Question"), {
      target: { value: "Which is a narrative form?" },
    });
    fireEvent.change(screen.getByLabelText("Correct answer"), { target: { value: "Short story" } });
    ["Invoice", "Receipt", "Shopping list"].forEach((value, index) =>
      fireEvent.change(screen.getByLabelText(`Wrong answer ${index + 1}`), { target: { value } }),
    );
    fireEvent.change(screen.getByLabelText(/Short explanation/), {
      target: { value: "A short story tells a narrative." },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Add this question" }).closest("form")!);
    fireEvent.submit(document.getElementById("quiz-form")!);
    await waitFor(() => expect(state.saved).toHaveBeenCalledWith("saved-id"));
    expect(state.call).toHaveBeenCalledWith(
      "save_quiz",
      expect.objectContaining({
        p: expect.objectContaining({
          subject: "Creative writing",
          questions: [expect.objectContaining({ topic: "Storytelling", correct: 0 })],
        }),
      }),
    );
  });
});
