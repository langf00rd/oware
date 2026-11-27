import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// "Your move" reminders for games against the computer, sent by the phone itself while you're
// away from the app (screen off or another app open). No server and no push service involved.

const CHANNEL = 'your-move';
const SOUND = 'turn.wav'; // the same two-note chime the game plays for your turn
let allowed: Promise<boolean> | null = null;

/**
 * Asks, once, whether the app may tell you when it's your move. Called when a computer game
 * starts, so the question comes with an obvious reason. Later calls reuse the first answer.
 */
export function prepareReminders(): Promise<boolean> {
  allowed ??= (async () => {
    if (Platform.OS === 'android') {
      // Android needs a channel before it will even show the permission prompt.
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Your move',
        importance: Notifications.AndroidImportance.HIGH,
        sound: SOUND,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch(() => false);
  return allowed;
}

/** Shows a reminder a moment from now (the app is already in the background when this runs). */
export async function remind(body: string) {
  if (!(await prepareReminders())) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Oware', body, sound: SOUND },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: CHANNEL },
  }).catch(() => {});
}

/** Back in the app: any reminder has done its job. */
export function clearReminders() {
  Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
  Notifications.dismissAllNotificationsAsync().catch(() => {});
}
