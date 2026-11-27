import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { AuthFailed, request } from './src/api';
import { preloadFeedback, setMuted } from './src/feedback';
import { Game } from './src/screens/Game';
import { Home } from './src/screens/Home';
import { Leaderboard } from './src/screens/Leaderboard';
import { LiveGames } from './src/screens/LiveGames';
import { Lobby } from './src/screens/Lobby';
import { Onboarding } from './src/screens/Onboarding';
import { PastGames } from './src/screens/PastGames';
import { Replay } from './src/screens/Replay';
import { SecureAccount, SignIn } from './src/screens/Account';
import { Profile } from './src/screens/Profile';
import { useStored } from './src/storage';
import type { PastGame, Player } from './src/types';
import { styles as ui } from './src/ui';
import { useGame } from './src/useGame';
import { useSoloGame, type Difficulty } from './src/useSoloGame';

type Page = 'home' | 'leaderboard' | 'live' | 'profile' | 'history';
type Me = { token: string; player: Player };

export default function App() {
  const [fontsLoaded] = useFonts({ Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold });
  const [me, setMe, meReady] = useStored<Me | null>('me', null);
  const [difficulty, setDifficulty, settingsReady] = useStored<Difficulty>('difficulty', 'medium');
  const [muted, saveMuted, mutedReady] = useStored('muted', false);
  const [tilt, saveTilt, tiltReady] = useStored('tilt', false); // the 3D board is opt-in
  const [page, setPage] = useState<Page>('home');
  const [signingIn, setSigningIn] = useState(false); // signed out: onboarding or sign-in
  const [replaying, setReplaying] = useState<PastGame | null>(null);

  const forget = () => setMe(null); // the server no longer knows this player: onboard again
  const online = useGame(me && { token: me.token }, forget);
  const solo = useSoloGame(me?.player ?? null, difficulty);
  const inGame = Boolean(online.room || solo.room);

  useEffect(() => setMuted(muted), [muted]);

  useEffect(() => {
    preloadFeedback(); // load and warm up sounds while the player is still on the home screen
  }, []);

  // Refresh my profile (rating, record) whenever I'm back outside a game.
  useEffect(() => {
    if (!me || inGame) return;
    request({ t: 'auth', token: me.token }, 'me')
      .then((r) => setMe({ ...me, player: r.player }))
      .catch((err) => err instanceof AuthFailed && forget());
    // Only on entering/leaving games and pages, not on every profile change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.token, inGame, page]);

  if (!fontsLoaded || !meReady || !settingsReady || !mutedReady || !tiltReady) return null;

  const game = solo.room ? solo : online;
  const { room } = game;
  const busy = online.status === 'connecting';

  const signedIn = (player: Player, token: string) => {
    setMe({ token, player });
    setPage('home');
  };
  const signOut = () => {
    if (me) request({ t: 'sign-out', token: me.token }, 'signed-out').catch(() => {}); // offline: forget locally anyway
    forget();
    setSigningIn(true);
  };

  let screen;
  if (!me) {
    screen = signingIn ? (
      <SignIn onDone={signedIn} onCreate={() => setSigningIn(false)} />
    ) : (
      <Onboarding onDone={signedIn} onSignIn={() => setSigningIn(true)} />
    );
  } else if (!me.player.hasAccount && !room) {
    // Never interrupt a game for this; it's asked as soon as the player is back outside one.
    screen = <SecureAccount me={me.player} token={me.token} onDone={(player) => setMe({ ...me, player })} />;
  } else if (room?.opponent === 'waiting' && room.seat !== null) {
    screen = <Lobby code={room.code} isPublic={room.isPublic} onCancel={game.leave} />;
  } else if (room) {
    screen = <Game room={room} tilt={tilt} onAway={solo.room ? solo.finishComputerTurn : undefined} onMove={game.move} onRematch={game.rematch} onLeave={game.leave} />;
  } else if (replaying) {
    screen = <Replay game={replaying} token={me.token} tilt={tilt} onBack={() => setReplaying(null)} />;
  } else if (page === 'history') {
    screen = <PastGames token={me.token} onOpen={setReplaying} onBack={() => setPage('home')} />;
  } else if (page === 'leaderboard') {
    screen = <Leaderboard me={me.player} onBack={() => setPage('home')} />;
  } else if (page === 'live') {
    screen = <LiveGames busy={busy} error={online.error} onJoin={online.join} onWatch={online.watch} onBack={() => setPage('home')} />;
  } else if (page === 'profile') {
    screen = (
      <Profile
        me={me.player}
        difficulty={difficulty}
        onDifficulty={setDifficulty}
        muted={muted}
        onMuted={saveMuted}
        tilt={tilt}
        onTilt={saveTilt}
        onSignOut={signOut}
        onBack={() => setPage('home')}
      />
    );
  } else {
    screen = (
      <Home
        me={me.player}
        busy={busy}
        error={online.error}
        onPlayComputer={solo.start}
        onCreate={online.create}
        onJoin={online.join}
        onWatch={online.watch}
        onClearError={online.clearError}
        muted={muted}
        onToggleMute={() => saveMuted(!muted)}
        go={setPage}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={ui.screen}>
        <StatusBar style="dark" />
        <View style={ui.column}>
          {online.status === 'reconnecting' && <Text style={[ui.caption, { paddingVertical: 4 }]}>Reconnecting…</Text>}
          {screen}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
