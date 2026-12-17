global mistyStage := ""
global mistyStarted := 0

MistyMode() => cfg.Has("mode") && cfg["mode"] = "Misty Village"
MISTY_MAP() => "Misty Village"
MistyLobbyOn() => cfg.Get("mistyLobby", 0) ? true : false
MistyWaitNext() => MistyMode() && cfg.Get("mistyWaitNext", 0)
MistySkipNight() => cfg.Get("mistySkipNight", 0) ? true : false

MistyPickerAt(&x, &y) {
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            res := OCR.FromRect(ox + 100, oy + 90, 600, 420, OcrLang(), tf)
            title := 0
            for ln in res.Lines {
                if RegExMatch(ln.Text, "i)v[il1|]{2}age\W*stag")
                    continue
                if !IsObject(title) && RegExMatch(ln.Text, "i)want\s*to\s*p[l1I|]ay|where\s*do\s*you")
                    title := ln
                for wd in ln.Words
                    if RegExMatch(wd.Text, "i)^\W*m[il1|]sty\W*$") {
                        x := Round(100 + wd.x + wd.w / 2), y := Round(90 + wd.y + wd.h / 2)
                        return true
                    }
            }
            if IsObject(title) {
                x := Round(100 + title.x + title.w / 2), y := Round(90 + title.y + title.h / 2) + 88
                return true
            }
        }
    }
    return false
}

MistyPanelUp(&tx := 0, &ty := 0) {
    tx := 0, ty := 0
    try {
        WinGetClientPos &ox, &oy, , , RBX
        res := OCR.FromRect(ox + 150, oy + 180, 500, 230, OcrLang(), {scale: 2, grayscale: true})
        for ln in res.Lines
            if RegExMatch(ln.Text, "i)m[il1|]sty\W*v[il1|]{2}age|v[il1|]{2}age\W*stag") {
                tx := Round(150 + ln.x + ln.w / 2), ty := Round(180 + ln.y + ln.h / 2)
                return true
            }
        return RegExMatch(res.Text, "i)n[il1|]ght\W*stag|day\W*stag") > 0
    }
    return false
}

MistySquare(night, tx, ty, &x, &y) {
    if tx >= 300 && tx <= 500 && ty >= 190 && ty <= 290
        x := tx + (night ? 65 : -64), y := ty + 85
    else
        x := night ? 464 : 335, y := 324
}

MistyNightClosed() {
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            t := OCR.FromRect(ox + 40, oy + 410, 720, 100, OcrLang(), tf).Text
            if RegExMatch(t, "i)on[l1I|]y\W*open|open\W*at\W*n[il1|]ght")
                return true
        }
    }
    return false
}

MistySelectUp() => PadCancelUp() && ColorShare(360, 426, 440, 448, (r, g, b) => g >= 170 && r <= 150 && b <= 120) >= 0.3

MistyWalk() {
    FocusRoblox()
    try {
        SendKeys("{d down}")
        Wait(3000)
        SendKeys("{d up}")
        SendKeys("{s down}")
        Wait(1000)
        SendKeys("{s up}")
    } finally
        ReleaseKeys()
    Wait(500)
}

MistyToPad(&tx, &ty) {
    loop 3 {
        Stale()
        if MistyPanelUp(&tx, &ty)
            return true
        Step("lobby: Play")
        Clk(85, 295)
        t0 := A_TickCount, found := false
        while A_TickCount - t0 < 5000 {
            if found := MistyPickerAt(&px, &py)
                break
            Wait(300)
        }
        if !found {
            AddLog("Misty Village: no 'Where do you want to Play?' window after Play" (A_Index < 3 ? ", trying again" : ""))
            ClosePopups()
            continue
        }
        before := SceneSig()
        Step("lobby: Misty Village")
        Clk(px, py)
        Step("lobby: waiting for the teleport to Misty Village")
        WaitAreaTeleport(before, true)
        Step("walking to the Misty Village stages")
        MistyWalk()
        t0 := A_TickCount
        while A_TickCount - t0 < 4000 {
            if MistyPanelUp(&tx, &ty)
                return true
            Wait(300)
        }
        AddLog("Misty Village: the stages window didn't open after the walk" (A_Index < 3 ? ", trying again" : ""))
    }
    return MistyPanelUp(&tx, &ty)
}

StartMisty() {
    global mistyStage, mistyStarted
    Step("lobby: going to Misty Village")
    AddLog("In the lobby, going to Misty Village")
    Clk(400, 340), Clk(400, 390)
    CloseChat()
    ClosePopups()
    if !MistyToPad(&tx, &ty)
        return MistyFail("entry", "couldn't reach the Misty Village stages (Play, Misty Village, D 3 s, S 1 s)")
    skip := MistySkipNight()
    mistyStage := "Night", closed := false
    if !skip {
        MistySquare(true, tx, ty, &nx, &ny)
        Step("Misty Village: Night Stages")
        Clk(nx, ny)
    }
    t0 := A_TickCount
    while !skip && A_TickCount - t0 < 3000 {
        Stale()
        if MistySelectUp()
            break
        if MistyNightClosed() {
            closed := true
            break
        }
        Wait(250)
    }
    Stale()
    if !MistySelectUp() {
        AddLog(skip ? "Misty Village: Skip Night Stages is on, playing the Day Stage"
            : closed ? "Misty Village: night stages only open at night, playing the Day Stage"
            : "Misty Village: Night Stages didn't open, playing the Day Stage")
        mistyStage := "Day"
        MistySquare(false, tx, ty, &dx, &dy)
        Step("Misty Village: Day Stages")
        Clk(dx, dy)
        if !WaitFor(() => (Stale(), MistySelectUp()), 4000, 250)
            return MistyFail("select", "the stage's Select window didn't open after Day Stages")
    }
    Wait(400)
    if !PadStart("Misty Village")
        return false
    mistyStarted++
    AddLog("Misty Village " mistyStage " Stage started (" mistyStarted " this session)")
    LoadStage(MISTY_MAP())
    return true
}

MistyFail(kind, why) {
    AddLog("Misty Village: " why ". Send Logs\misty_" kind "_....bmp in Discord")
    SaveDebugShot("misty_" kind)
    Stale()
    if PadCancelUp()
        Clk(401, 525)
    Wait(1500)
    return false
}

MistyEndWord(re, &bx, &by) => OcrFindWord(120, 30, 560, 170, re, &bx, &by) || OcrFindWord(0, 300, 800, 300, re, &bx, &by)

MistyEndUp() {
    Stale()
    return Det("EndScreen") || FindOpenDungeon(&bx, &by)
}

MistyEnd() {
    what := lastResult = "win" ? "won" : lastResult = "loss" ? "lost" : "round over"
    if ChallengeLeave()
        return
    if MistyWaitNext() {
        MistyWaitNextMap(what)
        return
    }
    if MistyLobbyOn() {
        AddLog("Misty Village: " what ", back to the lobby to start again")
        MistyToLobby()
        return
    }
    AddLog("Misty Village: " what ", replaying")
    MistyReplay()
}

MistyToLobby() {
    Step("Misty Village: Return to lobby")
    if MistyEndWord(LobbyWordRe(), &bx, &by) {
        Clk(bx, by)
        Wait(800)
    }
    BackToLobby()
}

MistyReplay() {
    Step("Misty Village: Replay")
    gone := false
    loop 3 {
        Stale()
        if MistyEndWord("i)^\W*rep[l1I|]ay\W*$", &bx, &by) || FindOpenDungeon(&bx, &by)
            Clk(bx, by)
        else if A_Index = 1
            ClickOpenDungeon()
        if gone := WaitFor(() => !MistyEndUp(), 12000, 400)
            break
    }
    if !gone {
        AddLog("Misty Village: Replay didn't take, back to the lobby to start again")
        BackToLobby()
        return
    }
    Step("Misty Village: waiting for the next round")
    t0 := A_TickCount
    while A_TickCount - t0 < 10000 {
        Stale()
        if !FoolGear() || Det("Lobby")
            break
        Wait(250)
    }
    Stale()
    if Det("Lobby")
        return
    LoadStage(MISTY_MAP())
}

MistyWaitNextMap(what) {
    static lastLog := 0
    if A_TickCount - lastLog > 60000 {
        lastLog := A_TickCount
        AddLog("Misty Village: " what ", not pressing Replay or Return to lobby, waiting for the next map")
    }
    Step("Misty Village: waiting for the next map")
    t0 := A_TickCount, lastPoke := 0
    while A_TickCount - t0 < 600000 {
        Stale()
        if Det("Lobby")
            return
        if !FoolGear() {
            LoadStage(MISTY_MAP())
            return
        }
        if Det("Next")
            return
        if !MistyEndUp() && A_TickCount - lastPoke > 3000 {
            lastPoke := A_TickCount
            ClickAway()
        }
        Wait(250)
    }
}
