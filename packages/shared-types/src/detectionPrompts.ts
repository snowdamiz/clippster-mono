/** Editorial briefs shared across detection modes and clients. */
export const defaultPromptContent = `Find the strongest publishable moments across the recording or live window.

Look for an ordinary interaction that changes direction. A confident prediction fails, an innocent question gets an outrageous answer, someone accidentally reveals a secret, or an overlooked detail changes a whole story. Keep the expectation and consequence together.

Seek quick wit, deadpan humor, teasing, chemistry, unfortunate timing, self-awareness, awkward misunderstandings and memorable observations. Preserve the line that makes the response funny. For a disagreement keep the challenge and the decisive reply.

Give quiet moments equal consideration. A specific admission, embarrassing experience, act of kindness, unexpected insight, useful explanation or counterintuitive opinion can stand alone. Capture what makes it surprising, relatable or worth discussing.

Choose the strongest version of each event. Skip routine conversation, unexplained excitement and repeated reactions. Identify the particular detail a viewer would want to share.`;

export const gamingPromptContent = `Find exceptional gaming highlights and entertaining player interactions.

For a clutch, comeback, difficult challenge, unlikely survival or decisive play, establish the stakes, attempt, result and meaningful reaction. Look for improbable strategies, discoveries, rare events and unusual mechanics that change what the player thought possible.

Keep confidence and consequence together. Preserve the boast before a disastrous mistake, the trash talk before a reversal, or the plan before an accidental success. Distinguish a memorable failure from another routine death.

Watch for team chemistry, sabotage, betrayals, unexpected cooperation, proximity conversations, communication breakdowns, arguments and unusually funny replies. Keep both sides when the response depends on the exchange. Include distinctive commentary even during ordinary play.

Use explicit dialogue for reported results. Never infer a weapon, score, opponent, win or clutch from shouting. With attached video, check the action itself for silent skill or comedy. Skip routine eliminations, repetitive complaints and unexplained celebrations.`;

export const gamblingPromptContent = `Find consequential gambling decisions, unusual outcomes and entertaining reversals.

Look for clearly established stakes, a difficult choice, an unexpected change of plan, rare outcomes, surprising multipliers, last-chance results, premature celebration, dramatic recovery or an abrupt disappointment. Preserve the decision or prediction, just enough anticipation, the actual result and the meaningful response.

Include disagreements over decisions, competing predictions, unusual mistakes and humor caused by the consequences. Skip repetitive spins, ordinary bonuses, unexplained numbers and generic excitement.

Distinguish wager, balance, multiplier, potential payout, actual payout, reported loss and profit. Preserve units. Never assume currency, ownership, real-money status or a completed payout. Only claim profit when the values and their relationship are clear. Rely on explicit speech or unambiguously readable attached footage.

Keep captions factual. Avoid promotional claims, guarantees and suggestions that results are reliably repeatable.`;

export const breakingNewsPromptContent = `Find breaking news, consequential announcements, firsthand accounts and original commentary on current events.

Prioritize what changed. Look for a decision, cancellation, disclosure, correction, direct response to criticism, significant update, revealing detail or surprising shift in opinion. Preserve the question or claim being answered and the evidence or argument that makes the response meaningful.

Distinguish firsthand knowledge, secondhand reporting, allegation, rumor, opinion, prediction, speculation and satire. Keep attribution, corrections and qualifications such as "I think", "I was told", "if true" and "I haven't confirmed this" in the cut and reflect them accurately in the title and caption.

Use supplied news only for direct matches to the same person and development. Keyword overlap alone proves nothing. Never call an old event breaking or a topic trending without supporting evidence. An original announcement can stand on its own without a supplied article.

Skip repeated summaries, vague references, name-dropping and generic outrage.`;

export const irlPromptContent = `Find compelling IRL and Just Chatting moments through human behavior and conversational chemistry.

Look for unexpected encounters, awkward questions, rejection, flirting, playful exchanges, failed attempts to impress someone, misunderstandings and the instant someone realizes their mistake. Preserve the attempt before the rejection and the clue before the realization.

Seek quick wit, teasing, deadpan comebacks, accidental insults, self-deprecation, absurd reasoning and unexpectedly honest answers. Keep the line that gives a short response its meaning.

For confrontations preserve the issue and the pushback. For personal stories, confessions, embarrassing memories, kindness, support or vulnerability, find the specific detail and response that give the moment emotional weight.

Use dialogue and supported timing. A pause alone does not prove discomfort. Never invent motives, relationships, appearances or actions. With attached video look for gestures, expressions, background surprises and silent reactions. Skip routine greetings and ordinary small talk.`;

export const musicPromptContent = `Find memorable music, performance and creative moments.

Look for an idea becoming a finished passage, spontaneous lyrics, improvisation, creative disagreement, unexpected collaboration, surprising feedback, a breakthrough in rehearsal or an artist explaining the origin or meaning of a work. Preserve a challenge when it makes the result more impressive.

With transcript evidence alone, focus on conversations, documented creative decisions, verbal exchanges, explicit descriptions and reactions with a clear cause. Never infer a beat drop, vocal quality, musical key, crowd response or technical execution from text timing. A transcript gap may contain music. Never turn transcription errors into invented lyrics.

With attached audio and video, evaluate phrasing, dynamics, instrumental execution, delivery, transitions, visible reactions, unexpected interruptions and recoveries. Include the buildup that makes the climax work. End on musical resolution. Preserve a compelling passage across gaps in speech.

Choose the strongest coherent passage or interaction. Skip repetitive rehearsal, routine setup and generic praise.`;

export const SYSTEM_DETECTION_PROMPTS = [
  { id: "system-defaultPromptContent", name: "Default Clip Detector", content: defaultPromptContent, system: true },
  { id: "system-gamingPromptContent", name: "Gaming Stream Clip Detector", content: gamingPromptContent, system: true },
  { id: "system-gamblingPromptContent", name: "Gambling Stream Clip Detector", content: gamblingPromptContent, system: true },
  { id: "system-breakingNewsPromptContent", name: "Breaking News & Trending Viral", content: breakingNewsPromptContent, system: true },
  { id: "system-irlPromptContent", name: "IRL & Just Chatting Clip Detector", content: irlPromptContent, system: true },
  { id: "system-musicPromptContent", name: "Music & Performance Clip Detector", content: musicPromptContent, system: true },
] as const;
