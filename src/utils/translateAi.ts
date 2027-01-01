export async function translateAiPayload<T>(
  payload: T,
  targetLanguage: string
): Promise<T> {
  const code = (targetLanguage || "en").toLowerCase().slice(0, 2);
  const language = code === "hi" || code === "bn" ? code : "en";

  try {
    const res = await fetch("/api/translate-json", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-App-Language": language,
      },
      body: JSON.stringify({ payload, language }),
    });
    if (!res.ok) return payload;
    const data = (await res.json()) as { translated?: T };
    return data.translated ?? payload;
  } catch {
    return payload;
  }
}
