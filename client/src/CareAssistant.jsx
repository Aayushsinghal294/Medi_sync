import { useEffect, useRef, useState } from "react";

function pageLabel(page) {
  return page === "portal" ? "Patient & doctor portal" : "Find care";
}

function parseCareSearch(question) {
  const text = question.toLowerCase();
  const hasSearchIntent = /\b(find|search|locate|show|get|nearby|nearest|closest|make me know)\b/.test(text);
  if (!hasSearchIntent || !/\bhospitals?\b/.test(text)) return null;

  const bed = /\b(ventilator)\b/.test(text)
    ? "ventilator"
    : /\b(icu|intensive care)\b/.test(text)
      ? "icu"
      : "general";
  const treatmentMatch = text.match(/\bfor\s+(.+?)(?=\s+(?:near|close to)\b|$)/);
  if (!treatmentMatch) return null;

  const treatment = treatmentMatch[1]
    .replace(/\b(?:with|and)\s+(?:an?\s+)?(?:icu|intensive care(?: unit)?|ventilator|general bed)\b.*$/, "")
    .replace(/\b(?:at|in)\s+(?:the\s+)?(?:nearest|nearby)\s+hospital.*$/, "")
    .replace(/\b(?:nearby|nearest|closest)\s+hospitals?\b.*$/, "")
    .replace(/\bhospitals?\b.*$/, "")
    .replace(/\b(?:near me|please)\b.*$/, "")
    .replace(/[.,!?;:]+$/, "")
    .trim();
  if (!treatment || /\b(?:hospital|nearby|nearest|closest)\b/.test(treatment)) return null;
  return { treatment, bed };
}

function answerFor(question, page, context) {
  const text = question.toLowerCase();
  const isDoctor = context.userRole === "doctor";
  const isPatient = context.userRole === "patient";
  const appointmentCounts = context.appointments;

  if (/\b(emergency|can't breathe|cannot breathe|chest pain|heart attack|stroke|unconscious|severe bleeding|overdose|poisoning)\b/.test(text)) {
    return {
      text: "I can’t assess an emergency. Call emergency services now: 112 or ambulance 108 in India. Don’t wait for an online response.",
      actions: [{ label: "Call 112", href: "tel:112" }, { label: "Call ambulance 108", href: "tel:108" }]
    };
  }

  if (/\b(diagnos|symptom|treat|treatment advice|what medicine|which medicine|prescri|is it serious)\b/.test(text)) {
    return {
      text: "I can help you use MediSync, but I can’t diagnose symptoms or recommend treatment or medication. For care, search for a hospital or request an appointment with a clinician. If this may be an emergency, call 112 or 108.",
      actions: [{ label: "Find care", href: "#" }, { label: "Open patient portal", href: "#portal" }]
    };
  }

  if (/\b(why|match|rank|score|top|best|fastest)\b/.test(text) && page === "search") {
    const matches = context.search?.results || [];
    if (matches.length) {
      const top = matches[0];
      return {
        text: `${top.name} is currently the highest-ranked match (${top.rankingScore}/100), with an estimated ${top.timeToCare} minutes to care. The score weighs data freshness, estimated drive and wait times, and the available-bed ratio. Results require a verified hospital, matching department with an on-duty doctor, and eligible bed or wait estimate. Call to confirm details; this is not a medical suitability rating.`,
        actions: [{ label: "Review hospital results", href: "#" }]
      };
    }
    return {
      text: "MediSync ranks eligible nearby matches using data freshness, estimated drive and wait times, and available-bed ratio. Search results are estimates; call the hospital to confirm availability.",
      actions: [{ label: "Search for care", href: "#" }]
    };
  }

  if (/\b(find|search|hospital|nearby|location|bed request|request a bed|icu|ventilator)\b/.test(text)) {
    if (page === "search") {
      if (context.search?.results?.length) {
        const top = context.search.results[0];
        return {
          text: `Your search currently has ${context.search.count} matching hospital${context.search.count === 1 ? "" : "s"}. ${top.name} is ranked first, at about ${top.timeToCare} minutes to care. Choose “Call hospital” to confirm availability, or submit a bed request from a result.`,
          actions: [{ label: "Review results", href: "#" }]
        };
      }
      return {
        text: "Enter a department or treatment, choose the bed type, and allow browser location access. You can search and request a bed without signing in. Availability can change, so call the hospital before travelling.",
        actions: [{ label: "Go to Find care", href: "#" }]
      };
    }
    if (/\b(bed request|request a bed|icu|ventilator)\b/.test(text)) {
      return {
        text: "Bed requests start on Find care. Search for a department or treatment, choose the requested bed type, then submit a request from a matching hospital card. You don’t need to sign in.",
        actions: [{ label: "Open Find care", href: "#" }]
      };
    }
  }

  if (/\b(video|call|consultation|camera|microphone)\b/.test(text)) {
    if (appointmentCounts?.accepted > 0) {
      return {
        text: `You have ${appointmentCounts.accepted} accepted appointment${appointmentCounts.accepted === 1 ? "" : "s"}. Open the matching appointment card in the portal and choose Join video call. Allow camera and microphone access when prompted.`,
        actions: [{ label: "Open appointments", href: "#portal" }]
      };
    }
    return {
      text: "Video calls become available on an accepted appointment. Sign in to the Patient & doctor portal, check the appointment status, and use Join video call when it appears. Camera and microphone access are required.",
      actions: [{ label: "Open Patient & doctor", href: "#portal" }]
    };
  }

  if (/\b(medication|medicine|dose|tracker|reminder)\b/.test(text)) {
    if (isDoctor) {
      return {
        text: "The medication tracker is a patient-only personal recordkeeping tool. It does not create or change prescriptions; patients should follow their clinician’s instructions and prescription label.",
        actions: [{ label: "Open patient portal", href: "#portal" }]
      };
    }
    return {
      text: "The patient portal includes a medication tracker for personal schedules and checking off doses. It does not provide medication advice or change prescriptions; follow your clinician’s instructions and prescription label.",
      actions: [{ label: "Open patient portal", href: "#portal" }]
    };
  }

  if (/\b(status|pending|accepted|declined|cancel|cancelled|canceled|track|my appointments?)\b/.test(text)) {
    if (appointmentCounts) {
      const nextStep = isDoctor
        ? `${appointmentCounts.pending} request${appointmentCounts.pending === 1 ? "" : "s"} waiting for your review.`
        : `${appointmentCounts.pending} pending and ${appointmentCounts.accepted} accepted appointment${appointmentCounts.accepted === 1 ? "" : "s"}.`;
      const nextAction = isDoctor
        ? "Review pending requests and accept or decline them."
        : "You can cancel a request while it is pending.";
      return {
        text: `Your portal currently shows ${nextStep} Check Your appointments and use the status filter. ${nextAction} Accepted appointments can’t be cancelled here.`,
        actions: [{ label: "View appointments", href: "#portal" }]
      };
    }
    return {
      text: "Sign in to Patient & doctor to review appointment statuses. Patients can cancel a request while it is pending; accepted appointments appear with an option to join a video call.",
      actions: [{ label: "Open Patient & doctor", href: "#portal" }]
    };
  }

  if (/\b(book|doctor|sign in|sign-in|login|log in|register|account|review requests?)\b/.test(text)) {
    if (isDoctor) {
      return {
        text: "You’re signed in to the doctor workspace. Review incoming requests in Appointment requests. Patients submit requests; you can accept or decline them there.",
        actions: [{ label: "Open doctor workspace", href: "#portal" }]
      };
    }
    if (isPatient) {
      return {
        text: "In the patient portal, choose a doctor and a future date and time in Request an appointment. A request is not confirmed until the doctor accepts it. You can check its status under Your appointments.",
        actions: [{ label: "Open patient portal", href: "#portal" }]
      };
    }
    return {
      text: "Patients need an account to request appointments: open Patient & doctor, then create a patient account or sign in. You can still search for hospitals and request a bed without signing in. Doctor accounts are created by a hospital administrator.",
      actions: [{ label: "Open Patient & doctor", href: "#portal" }, { label: "Find care without signing in", href: "#" }]
    };
  }

  if (/\b(help|what can you do|where am i|this page)\b/.test(text)) {
    return {
      text: `You’re on ${pageLabel(page)}. I can explain hospital search and bed requests, appointment steps and statuses, video calls, or the patient medication tracker. I can’t diagnose or give treatment advice.`,
      actions: page === "portal"
        ? [{ label: "Find care", href: "#" }]
        : [{ label: "Patient & doctor", href: "#portal" }]
    };
  }

  return {
    text: `I can guide you around ${pageLabel(page)}. Try asking how to find a hospital, request a bed, book or track an appointment, join a video call, or use the medication tracker. I can’t provide diagnosis or treatment advice.`,
    actions: [
      { label: "Find care", href: "#" },
      { label: "Patient & doctor", href: "#portal" }
    ]
  };
}

function suggestionsFor(page, context) {
  if (page === "portal" && context.userRole === "patient") {
    return context.appointments?.pending
      ? ["What should I do about a pending appointment?", "How do video calls work?", "Where is my medication tracker?"]
      : ["How do I book an appointment?", "How do video calls work?", "Where is my medication tracker?"];
  }
  if (page === "portal" && context.userRole === "doctor") {
    return ["How do I review requests?", "How do video calls work?", "What can you help with?"];
  }
  if (page === "portal") {
    return ["How do I book an appointment?", "Can I search without signing in?", "How do doctors sign in?"];
  }
  return ["How do I find a hospital?", "Why is this a top match?", "How do I request a bed?"];
}

export default function CareAssistant({ page, context, onSearchRequest }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [waitingForSearch, setWaitingForSearch] = useState(false);
  const logRef = useRef(null);
  const suggestions = suggestionsFor(page, context);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    const search = context.search;
    if (!waitingForSearch || !["complete", "failed"].includes(search?.status)) return;
    const found = search.status === "complete" && search.count > 0;
    const summary = found
      ? `Found ${search.count} nearby match${search.count === 1 ? "" : "es"}. ${search.results.map((hospital, index) =>
        `${index + 1}. ${hospital.name}, about ${hospital.timeToCare} minutes to care`
      ).join("; ")}. Full hospital cards are shown below. Estimates can change, so call before travelling.`
      : search.status === "complete"
        ? "The search finished but found no eligible nearby matches. Try a broader department or another bed type. In an emergency, call 112 or 108."
        : "I couldn’t complete that search. Check the message on the page, allow location access if prompted, then try again.";
    setMessages((current) => [
      ...current,
      {
        id: `${Date.now()}-search-result`,
        from: "guide",
        text: summary,
        actions: found ? [{ label: "Show hospital results", href: "#" }] : []
      }
    ]);
    setWaitingForSearch(false);
  }, [context.search, waitingForSearch]);

  function send(question) {
    const cleaned = question.trim();
    if (!cleaned) return;
    const safetyQuestion = /\b(emergency|can't breathe|cannot breathe|chest pain|heart attack|stroke|unconscious|severe bleeding|overdose|poisoning|diagnos|symptom|treat|what medicine|which medicine|prescri)\b/i.test(cleaned);
    const careSearch = safetyQuestion ? null : parseCareSearch(cleaned);
    if (careSearch && onSearchRequest) {
      const bedLabel = careSearch.bed === "icu"
        ? "ICU"
        : careSearch.bed === "ventilator" ? "ventilator" : "general";
      setMessages((current) => [
        ...current,
        { id: `${Date.now()}-question`, from: "you", text: cleaned },
        {
          id: `${Date.now()}-search-start`,
          from: "guide",
          text: `Searching nearby hospitals for ${careSearch.treatment} (requested bed: ${bedLabel}). Allow location access if your browser asks.`
        }
      ]);
      setWaitingForSearch(true);
      onSearchRequest(careSearch);
      setDraft("");
      return;
    }
    const answer = answerFor(cleaned, page, context);
    setMessages((current) => [
      ...current,
      { id: `${Date.now()}-question`, from: "you", text: cleaned },
      { id: `${Date.now()}-answer`, from: "guide", text: answer.text, actions: answer.actions }
    ]);
    setDraft("");
  }

  return (
    <div className="care-assistant">
        <section id="assistant-panel" className="assistant-panel" aria-label="MediSync care guide" hidden={!open}>
          <header className="assistant-header">
            <div>
              <p className="eyebrow">MEDISYNC GUIDE</p>
              <h2>How can I help?</h2>
            </div>
            <button type="button" className="assistant-close" aria-label="Close care guide"
              onClick={() => setOpen(false)}>×</button>
          </header>
          <p className="assistant-context">
            Helping with: <strong>{pageLabel(page)}</strong>
            {context.userRole && <> · {context.userRole === "doctor" ? "Doctor" : "Patient"} portal</>}
            {context.search?.count > 0 && <> · {context.search.count} current matches</>}
          </p>
          <div className="assistant-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.length === 0 && (
              <div className="assistant-message assistant-message-guide">
                <p>Try “Find a nearby hospital for cardiology with ICU” to run a search; I’ll ask for location permission and show the results. I can also guide you through MediSync, but can’t diagnose or recommend treatment.</p>
              </div>
            )}
            {messages.map((message) => (
              <div key={message.id} className={`assistant-message assistant-message-${message.from}`}>
                <p>{message.text}</p>
                {message.actions?.length > 0 && (
                  <div className="assistant-actions">
                    {message.actions.map((action) => (
                      <a key={action.label} href={action.href} onClick={() => setOpen(false)}>{action.label}</a>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          {messages.length === 0 && (
            <div className="assistant-suggestions" aria-label="Suggested questions">
              {suggestions.map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => send(suggestion)}>{suggestion}</button>
              ))}
            </div>
          )}
          <form className="assistant-form" onSubmit={(event) => {
            event.preventDefault();
            send(draft);
          }}>
            <label className="visually-hidden" htmlFor="assistant-question">Ask about using MediSync</label>
            <input id="assistant-question" value={draft} onChange={(event) => setDraft(event.target.value)}
              maxLength="300" placeholder="Ask about using MediSync…" />
            <button type="submit" disabled={!draft.trim()}>Send</button>
          </form>
          <p className="assistant-privacy">App guidance only. Messages stay in this tab and aren’t sent to an AI service.</p>
        </section>
      <button type="button" className="assistant-launcher" aria-expanded={open}
        aria-controls="assistant-panel" onClick={() => setOpen((value) => !value)}>
        <span className="assistant-spark" aria-hidden="true">✦</span>
        <span>{open ? "Close guide" : "Care guide"}</span>
      </button>
    </div>
  );
}
