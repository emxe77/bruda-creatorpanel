Menü: `/creator` oder `F7`.

Das Caller-Item eures Gangwar-Scripts startet den Fight:

```lua
exports['pruda-creatorpanel']:StartFight(jobA, jobB, minuten)
```

Weitere Exports: `StopFight(id)`, `SetFightScore(id, a, b)`, `GetFight(id)`, `GetFights()`, `IsFightActive(job)`, `IsCreator(source)`, `GetCreator(source | identifier)`

Events: `pruda_creator:fightStarted(fight)`, `pruda_creator:fightEnded(fight, winnerJob, reason)` 