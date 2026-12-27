// The prompts are written as one text. Google's engine takes them turn by turn.
export type Turn = ["system" | "user" | "assistant", string];
export const turnsOf = (prompt: string) =>
  [
    ...prompt.matchAll(
      /<\|im_start\|>(system|user|assistant)\n([\s\S]*?)(?:<\|im_end\|>|(?=<\|im_start\|>)|$)/g,
    ),
  ]
    .map(
      ([, who, text]) =>
        [who, text.replace("<think>\n\n</think>\n\n", "").trim()] as Turn,
    )
    // The last one is where the answer goes.
    .filter(([, text]) => text);
