"use client";

import { useRef, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api-client";
import { usePortalAuth } from "@/lib/auth-context";
import { DashboardIcon } from "./dashboard/dashboard-icon";
import { usePatientDemo } from "./patient-demo-context";
import { PatientSectionLayout } from "./patient-section-layout";
import { PatientWellnessForm } from "./patient-wellness-form";
import styles from "./patient-features.module.css";

type ChatMessage = {
  id: number;
  speaker: "assistant" | "you";
  text: string;
};

function formatCheckInDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

interface WellnessChatApiResponse {
  conversation_id: string;
  message_id: string;
  reply: string;
  guard_result: string;
  flags_raised: string[];
  suggest_appointment: boolean;
}

export function PatientWellnessPage() {
  const { state } = usePatientDemo();
  const { token } = usePortalAuth("patient");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      speaker: "assistant",
      text: "Welcome. Ask me about general wellness habits like water, sleep, food, or light activity.",
    },
  ]);
  const nextMessageId = useRef(2);
  const checkIns = [...state.checkIns].sort((left, right) =>
    right.createdAt.localeCompare(left.createdAt),
  );

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = chatInput.trim();
    if (!text || sending) return;

    const userMsgId = nextMessageId.current;
    nextMessageId.current += 2;
    setMessages((current) => [...current, { id: userMsgId, speaker: "you", text }]);
    setChatInput("");
    setSending(true);

    try {
      const res = await apiRequest<WellnessChatApiResponse>("/api/v1/wellness-ai/chat", {
        method: "POST",
        token,
        body: { message: text, conversation_id: conversationId },
      });
      setConversationId(res.conversation_id);
      setMessages((current) => [
        ...current,
        { id: userMsgId + 1, speaker: "assistant", text: res.reply },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reach wellness assistant.";
      setMessages((current) => [
        ...current,
        { id: userMsgId + 1, speaker: "assistant", text: msg },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <PatientSectionLayout activeHref="/patient/wellness" title="Wellness">
      <section className={styles.pageSection}>
        <div className={styles.pageIntro}>
          <div>
            <p className={styles.eyebrow}>Wellness workspace</p>
            <h2>Check-ins and assistant demo</h2>
            <p>
              Review your saved fictional check-ins or try a scripted chat
              interaction.
            </p>
          </div>
          <span className={styles.demoBadge}>NO REAL AI</span>
        </div>

        <div className={styles.wellnessGrid}>
          <div className={styles.wellnessColumn}>
            <section aria-labelledby="daily-checkin-heading" className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Local demo state</p>
                  <h3 id="daily-checkin-heading">Daily check-in</h3>
                </div>
              </div>
              <p className={styles.mutedText}>
                Responses are saved in this browser only. They are not sent to
                a care team.
              </p>
              <PatientWellnessForm />
            </section>

            <section aria-labelledby="checkin-history-heading" className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <p className={styles.eyebrow}>Previous responses</p>
                  <h3 id="checkin-history-heading">Check-in history</h3>
                </div>
                <span className={styles.countBadge}>{checkIns.length}</span>
              </div>
              {checkIns.length ? (
                <ul className={styles.checkInHistory}>
                  {checkIns.map((checkIn) => (
                    <li key={checkIn.id}>
                      <strong>{formatCheckInDate(checkIn.date)}</strong>
                      <span>
                        Mood: {checkIn.mood} · Energy: {checkIn.energy}/5 ·
                        Sleep: {checkIn.sleepQuality}
                      </span>
                      <small>
                        Saved {new Intl.DateTimeFormat("en", {
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(checkIn.createdAt))}
                        {" · Browser demo only"}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.emptyState} role="status">
                  No check-ins have been saved in this browser.
                </p>
              )}
            </section>
          </div>

          <section aria-labelledby="assistant-heading" className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <p className={styles.eyebrow}>Scripted conversation</p>
                <h3 id="assistant-heading">Wellness assistant demo</h3>
              </div>
              <span className={styles.demoBadge}>SIMULATED</span>
            </div>
            <p className={styles.inlineNotice} role="note">
              No AI service is connected. Messages stay in page memory and
              disappear when you leave or reload. Do not enter real or
              sensitive health information.
            </p>
            <ol
              aria-label="Demo chat messages"
              aria-live="polite"
              className={styles.chatMessages}
              role="log"
            >
              {messages.map((message) => (
                <li
                  className={
                    message.speaker === "you"
                      ? styles.userMessage
                      : styles.assistantMessage
                  }
                  key={message.id}
                >
                  <span>{message.speaker === "you" ? "You" : "Demo assistant"}</span>
                  <p>{message.text}</p>
                </li>
              ))}
            </ol>
            <form className={styles.chatForm} onSubmit={sendMessage}>
              <label className={styles.field} htmlFor="wellness-chat-input">
                <span>Message the simulated assistant</span>
                <textarea
                  id="wellness-chat-input"
                  maxLength={500}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Type a fictional demo message only"
                  rows={3}
                  value={chatInput}
                />
              </label>
              <div className={styles.chatActions}>
                <small>{chatInput.length}/500 · Not sent externally</small>
                <button
                  className={styles.primaryButton}
                  disabled={!chatInput.trim()}
                  type="submit"
                >
                  Send demo message
                  <DashboardIcon name="arrow" />
                </button>
              </div>
            </form>
          </section>
        </div>
      </section>
    </PatientSectionLayout>
  );
}
