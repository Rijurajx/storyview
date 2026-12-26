import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Action, Alert, type Palette } from "./kit";
import {
  endpoint,
  explain,
  newCode,
  operate,
  unreadable,
  type Operation,
} from "./backup";
import type { DB } from "./store";
export function BackupPanel({
  db,
  p,
  busy,
  working,
}: {
  db: DB;
  p: Palette;
  busy: boolean;
  working: (value: boolean) => void;
}) {
  const [code, enter] = useState(""),
    [status, show] = useState(""),
    [generated, generate] = useState(false);
  const info = (text: string) => (
    <Text style={{ fontSize: 16, lineHeight: 24, color: p.soft }}>{text}</Text>
  );
  const run = async (op: Operation, checked = false) => {
    if (busy) return;
    const key = code.replace(/\s/g, "").toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(key))
      return show("Generate a recovery code or enter the one you saved.");
    if (!checked && ["export", "create", "update"].includes(op)) {
      const lost = unreadable(db);
      if (lost.length)
        return Alert.alert(
          lost.length === 1
            ? "One file can’t be found"
            : lost.length + " files can’t be found",
          [...new Set(lost.map((x) => x.kind + " in " + x.title))]
            .slice(0, 5)
            .join("\n") +
            (lost.length > 5 ? "\nand more" : "") +
            "\n\nEverything else can still be saved. The backup keeps their captions, dates and places as notes.",
          [
            { text: "Save everything else", onPress: () => run(op, true) },
            { text: "Cancel", style: "cancel" },
          ],
        );
    }
    working(true);
    show("Working… Keep Storyview open.");
    try {
      show(await operate(db, op, key));
    } catch (error) {
      show(explain(error));
    } finally {
      working(false);
    }
  };
  const action = (op: Operation, label: string, detail: string) => (
    <Action
      label={label}
      p={p}
      press={() =>
        Alert.alert(label + "?", detail, [
          { text: "Cancel" },
          {
            text: "Continue",
            style: op === "delete" ? "destructive" : "default",
            onPress: () => run(op),
          },
        ])
      }
    />
  );
  return (
    <>
      {info(
        "Backups are manual. Each copy includes every board, note, letter, media file, song link and saved location. It excludes settings, unfinished drafts, visit invitations, Firefly’s models, what Firefly noticed and your conversations with it.",
      )}
      {info(
        "Your recovery code unlocks your copies. Anyone with it can read them. Store it separately in a password manager. There is no reset.",
      )}
      {!!status && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: p.ink, fontSize: 18 }}
        >
          {status}
        </Text>
      )}
      {!busy && (
        <>
          {!code && (
            <Action
              label="Generate recovery code"
              solid
              p={p}
              press={() => {
                enter(newCode());
                generate(true);
                show("");
              }}
            />
          )}
          {generated ? (
            <View>
              <Text
                selectable
                style={{ fontSize: 16, lineHeight: 24, color: p.ink }}
              >
                {code}
              </Text>
              <Action
                label="I saved my code"
                p={p}
                press={() => generate(false)}
              />
            </View>
          ) : (
            <>
              <TextInput
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                secureTextEntry
                placeholder="Enter recovery code"
                placeholderTextColor={p.soft}
                accessibilityLabel="Recovery code"
                value={code}
                onChangeText={enter}
                style={{
                  fontSize: 18,
                  minHeight: 54,
                  borderColor: p.soft,
                  borderBottomWidth: 1,
                  color: p.ink,
                }}
              />
              {action(
                "export",
                "Save encrypted file",
                "Only save with a randomly generated code you have kept. The selected folder may sync to a cloud account.",
              )}
              {action(
                "import",
                "Restore from file",
                "Select a Storyview file. Restored boards are added as separate copies. Existing boards stay in place.",
              )}
              {endpoint ? (
                <>
                  {info(
                    "Optional account at " +
                      endpoint +
                      ". The service receives a separate login token, encrypted data, network address, size and access times. One copy per account, up to 128 MiB. No automatic uploads.",
                  )}
                  {action(
                    "create",
                    "Create backup account",
                    "Create a private account with this recovery code and upload an encrypted copy of all boards.",
                  )}
                  {action(
                    "update",
                    "Replace account backup",
                    "The new encrypted copy replaces the previous one on the server.",
                  )}
                  {action(
                    "recover",
                    "Restore account copy",
                    "Download and add restored boards as separate copies.",
                  )}
                  {action(
                    "delete",
                    "Delete backup account",
                    "Permanently remove the remote backup. This cannot be undone. Local data and exported files remain.",
                  )}
                </>
              ) : (
                info(
                  "Account backup is unavailable in this build. You can store encrypted files in a folder you choose.",
                )
              )}
            </>
          )}
          {!!code && (
            <Action
              p={p}
              label="Clear code from this screen"
              press={() => {
                enter("");
                generate(false);
                show("");
              }}
            />
          )}
        </>
      )}
    </>
  );
}
