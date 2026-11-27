-- Replays: every friend game keeps its moves, so the players can watch it again.
-- Each entry is the house (0-11) that was played; houses 0-5 are player0's, so the first entry
-- also says who started. Games recorded before this have no moves and can't be replayed.
-- ("My games" looks players up through the games_player0/games_player1 indexes from 001.)
alter table games add column moves smallint[];
