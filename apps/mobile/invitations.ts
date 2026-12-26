import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { openDatabaseSync } from "expo-sqlite";
import { initialize, type DB, type Place } from "./store";
import {
  arrive,
  cooldown,
  gentleHour,
  leave,
  noticed,
  watched,
} from "./visits";

// Region events only, for places the person turned on. No route is kept,
// nothing leaves the phone, and the lock screen never names the place.
const TASK = "storyview-visits";
const CHANNEL = "invitations";
const radius = 150;
Notifications.setNotificationHandler({
  // While the app is open the invitation waits quietly on Boards.
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
type Event = {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
};
TaskManager.defineTask<Event>(TASK, async ({ data, error }) => {
  if (error || !data?.region?.identifier) return;
  const db = openDatabaseSync("storyview.db");
  initialize(db);
  const place = Number(data.region.identifier);
  if (data.eventType === Location.GeofencingEventType.Enter) {
    const notice = arrive(db, place, Date.now());
    if (notice)
      await Notifications.cancelScheduledNotificationAsync(notice).catch(
        () => {},
      );
    return;
  }
  const due = leave(db, place, Date.now());
  if (due) noticed(db, place, await invite(due));
});
async function invite(due: number) {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Invitations after a visit",
    importance: Notifications.AndroidImportance.LOW,
    showBadge: false,
  });
  return Notifications.scheduleNotificationAsync({
    content: {
      title: "A quiet invitation",
      body: "If something stayed with you today, Storyview has a page open. It’s fine to let it pass.",
      sound: false,
      data: { visit: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(due),
      channelId: CHANNEL,
    },
  });
}
export const cancelNotice = (id: string | null) => {
  if (id)
    void Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
};
// Match the phone's regions to the places turned on. False means a permission
// was taken away and invitations are resting.
export async function sync(db: DB) {
  const places = watched(db);
  const started = await TaskManager.isTaskRegisteredAsync(TASK);
  const allowed =
    places.length > 0 &&
    (await Location.getBackgroundPermissionsAsync()).granted &&
    (await Notifications.getPermissionsAsync()).granted;
  if (!allowed) {
    if (started) await Location.stopGeofencingAsync(TASK).catch(() => {});
    return places.length === 0;
  }
  await Location.startGeofencingAsync(
    TASK,
    places.map((p) => ({
      identifier: String(p.id),
      latitude: p.lat!,
      longitude: p.lon!,
      radius,
    })),
  );
  return true;
}
export type Outcome = "on" | "notifications" | "location" | "unavailable";
export async function turnOn(db: DB, place: Place): Promise<Outcome> {
  if (!(await Notifications.requestPermissionsAsync()).granted)
    return "notifications";
  if (!(await Location.requestForegroundPermissionsAsync()).granted)
    return "location";
  if (!(await Location.requestBackgroundPermissionsAsync()).granted)
    return "location";
  db.runSync("UPDATE places SET monitor=1 WHERE id=?", place.id);
  try {
    if (await sync(db)) return "on";
  } catch {}
  db.runSync("UPDATE places SET monitor=0 WHERE id=?", place.id);
  return "unavailable";
}
export async function turnOff(db: DB, place: number) {
  const [visit] = db.getAllSync<{ notice: string | null }>(
    "SELECT notice FROM visits WHERE place=?",
    place,
  );
  cancelNotice(visit?.notice ?? null);
  db.runSync("DELETE FROM visits WHERE place=?", place);
  db.runSync("UPDATE places SET monitor=0 WHERE id=?", place);
  await sync(db).catch(() => {});
}
// Satellite positioning works offline but can take a while, or never answer
// indoors. Give up kindly instead of waiting forever.
export async function here(): Promise<[number, number] | null> {
  if (!(await Location.requestForegroundPermissionsAsync()).granted)
    return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => {
    timer = setTimeout(() => done(null), 20000);
  });
  const found = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    late,
  ]).finally(() => clearTimeout(timer));
  return found && [found.coords.latitude, found.coords.longitude];
}

// Firefly may write first, if asked to. One notice waits three days ahead and
// moves on every time the app opens, so it only finds someone who has been
// away. After one goes unanswered there is no other.
const WONDER = "storyview-wonder";
export async function mayReach() {
  return (await Notifications.requestPermissionsAsync()).granted;
}
export async function reach(on: boolean) {
  try {
    await Notifications.cancelScheduledNotificationAsync(WONDER).catch(
      () => {},
    );
    if (!on || !(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.setNotificationChannelAsync("wonder", {
      name: "Firefly wonders",
      importance: Notifications.AndroidImportance.LOW,
      showBadge: false,
    });
    await Notifications.scheduleNotificationAsync({
      identifier: WONDER,
      content: {
        title: "Firefly is wondering about something",
        body: "A small question about something you kept. Whenever you feel like it.",
        sound: false,
        data: { wonder: true },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(gentleHour(Date.now() + cooldown)),
        channelId: "wonder",
      },
    });
  } catch {}
}
