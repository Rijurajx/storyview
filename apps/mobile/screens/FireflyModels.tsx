import React, { useState } from "react";
import { Bubble, Card, Copy, Title } from "../kit";
import { Models, useJob } from "../LocalAI";
import { Page, useNav } from "../nav";
import { canRead, readAll } from "../understand";
import { unread } from "../knowledge";

// Models, and letting Firefly get to know what is already kept.
export function FireflyModels() {
  const nav = useNav();
  const { run, status, cancel } = useJob();
  const [, refresh] = useState(0);
  const all = unread(nav.db, undefined, true);
  const able = all.filter((x) => canRead(x.kind)).length;
  return (
    <Page title="Firefly">
      {!status && <Models changed={() => refresh((n) => n + 1)} />}
      <Card>
        <Title size={22}>Getting to know your boards</Title>
        {status ? (
          <>
            <Copy>{status}</Copy>
            <Copy style={{ fontSize: 14.5 }}>
              Keep Storyview open. Everything seen so far is kept if you stop.
            </Copy>
            <Bubble kind="soft" label="Stop here" press={cancel} />
          </>
        ) : all.length ? (
          <>
            <Copy>
              {`${all.length === 1 ? "One photo, video or recording is" : all.length + " photos, videos and recordings are"} new to Firefly. It gets to know each one when you talk about it, or it can look at them all now. Private boards are left alone.`}
            </Copy>
            {able > 0 ? (
              <Bubble
                kind="soft"
                icon="spark"
                label={
                  "Look at " + (able === 1 ? "it" : "all " + able) + " now"
                }
                press={() =>
                  void run(
                    async (job) => void (await readAll(nav.db, job)),
                    "It stopped early. What it has already seen is kept.",
                  ).finally(() => refresh((n) => n + 1))
                }
              />
            ) : (
              <Copy>Add a model above first.</Copy>
            )}
          </>
        ) : (
          <Copy>
            Firefly has seen and heard everything you’ve shared with it.
          </Copy>
        )}
      </Card>
      <Copy center style={{ fontSize: 13.5 }}>
        Firefly’s voice is made by ZONOS3-Mini, from Zyphra. How it sounds was
        shaped by the SYSPIN Bengali voice model and recordings of the SPIRE
        Lab, Indian Institute of Science, Bengaluru (CC BY 4.0, adapted).
        Bengali listening is by Erdene-Ochir Tuguldur, for Bengali.AI.
      </Copy>
    </Page>
  );
}
