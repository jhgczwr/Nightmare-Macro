global nightmareStarted := 0
global nightmareFloor := ""

NightmareMode() => cfg.Has("mode") && cfg["mode"] = "Nightmare"
NightmareSurvival() => cfg.Get("nightmareKind", 0) ? true : false
NightmareKindName() => NightmareSurvival() ? "Survival Mode" : "Stadium Fight"

NightmarePickerColours() => ColorShare(291, 222, 506, 248, (r, g, b) => r >= 220 && g >= 170 && b <= 90) >= 0.15
    && RowsWith(276, 285, 284, 365, (r, g, b) => g >= 200 && r <= 110 && b <= 140) >= 0.7
    && RowsWith(405, 285, 413, 365, (r, g, b) => g >= 180 && b >= 180 && r <= 90) >= 0.7

NightmarePickerAt(&sx, &sy, &vx, &vy) {
    sx := 334, sy := 322, vx := 463, vy := 322
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            res := OCR.FromRect(ox + 150, oy + 190, 500, 220, OcrLang(), tf)
            title := 0, st := 0, sv := 0
            for ln in res.Lines {
                if !IsObject(title) && RegExMatch(ln.Text, "i)se[l1I|]ect\W*mode")
                    title := ln
                for wd in ln.Words {
                    if !IsObject(st) && RegExMatch(wd.Text, "i)^\W*stad[il1|]um\W*$")
                        st := wd
                    else if !IsObject(sv) && RegExMatch(wd.Text, "i)^\W*surv[il1|]va[l1I|]\W*$")
                        sv := wd
                }
            }
            if IsObject(title) {
                tx := Round(150 + title.x + title.w / 2), ty := Round(190 + title.y + title.h / 2)
                if tx >= 300 && tx <= 500 && ty >= 200 && ty <= 270
                    sx := tx - 64, sy := ty + 87, vx := tx + 65, vy := ty + 87
                return true
            }
            if IsObject(st) && IsObject(sv) {
                sx := Round(150 + st.x + st.w / 2), sy := Round(190 + st.y + st.h / 2)
                vx := Round(150 + sv.x + sv.w / 2), vy := Round(190 + sv.y + sv.h / 2)
                return true
            }
        }
    }
    return NightmarePickerColours()
}

NightmareStadiumUp(&cx := 0, &cy := 0, &fl := "") {
    cx := 402, cy := 391, fl := ""
    up := false
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            res := OCR.FromRect(ox + 150, oy + 170, 500, 250, OcrLang(), tf)
            for ln in res.Lines {
                mx := 150 + ln.x + ln.w / 2, my := 170 + ln.y + ln.h / 2
                if my <= 230 && RegExMatch(ln.Text, "i)heaven|stad[il1|]um")
                    up := true
                if my >= 365 && my <= 420 && mx >= 320 && mx <= 490 && RegExMatch(ln.Text, "i)c[l1I|]imb\W*f[l1I|]oor\W*(\d+)?", &m) {
                    up := true, cx := Round(mx), cy := Round(my)
                    if m[1] != ""
                        fl := m[1]
                }
            }
            if up
                break
        }
    }
    if up && cx = 402 && cy = 391
        NightmareGreenAt(330, 365, 480, 420, 20, &cx, &cy)
    return up
}

NightmareGreenAt(x1, y1, x2, y2, need, &bx, &by) {
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Fresh()
        scr := FindText()
        n := 0, sx := 0, sy := 0, y := y1
        while y <= y2 {
            x := x1
            while x <= x2 {
                col := scr.GetColor(ox + x, oy + y, 0)
                r := (col >> 16) & 0xFF, g := (col >> 8) & 0xFF, b := col & 0xFF
                if g >= 170 && r <= 150 && b <= 120
                    n++, sx += x, sy += y
                x += 4
            }
            y += 4
        }
        if n >= need {
            bx := Round(sx / n), by := Round(sy / n)
            return true
        }
    }
    return false
}

NightmareStartUp() => ColorShare(320, 440, 475, 480, (r, g, b) => g >= 170 && r <= 150 && b <= 120) >= 0.3
    && (PadCancelUp() || ColorShare(345, 510, 450, 540, IsReddish) >= 0.3)

NightmareSurvUp(&hx := 0, &hy := 0) {
    hx := 398, hy := 400
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            res := OCR.FromRect(ox + 170, oy + 160, 470, 280, OcrLang(), tf)
            host := 0, title := false
            for ln in res.Lines {
                if RegExMatch(ln.Text, "i)surv[il1|]va[l1I|]\W*mode|endless|open\W*lobb")
                    title := true
                if !IsObject(host) && RegExMatch(ln.Text, "i)h[o0]st\W*[l1I|][o0]bby")
                    host := ln
            }
            if IsObject(host) {
                hx := Round(170 + host.x + host.w / 2), hy := Round(160 + host.y + host.h / 2)
                return true
            }
            if title {
                if NightmareGreenAt(330, 375, 470, 425, 8, &bx, &by)
                    hx := bx, hy := by
                return true
            }
        }
    }
    return false
}

NightmareHostLobby(hx, hy) {
    global nightmareFloor
    nightmareFloor := ""
    loop 2 {
        Step("Nightmare: Host Lobby" (A_Index > 1 ? " (again)" : ""))
        AddLog("Survival Mode: clicking Host Lobby at " hx "," hy)
        Clk(hx, hy)
        if WaitFor(() => (Stale(), NightmareStartUp() || FoolJoinUp() || OpenPortalRow()), 6000, 250)
            return NightmareGo()
        Stale()
        if !NightmareSurvUp(&hx, &hy)
            break
    }
    return NightmareFail("host", "'Game will begin soon...' (Start) didn't show after Host Lobby (out of Host Keys?)")
}

NightmareToPicker(&sx, &sy, &vx, &vy) {
    loop 3 {
        Stale()
        if NightmarePickerAt(&sx, &sy, &vx, &vy)
            return true
        Step("lobby: Play")
        Clk(85, 295)
        t0 := A_TickCount
        while A_TickCount - t0 < 5000 {
            if NightmarePickerAt(&sx, &sy, &vx, &vy)
                return true
            Wait(300)
        }
        AddLog("Nightmare: no 'Select Mode:' window after Play" (A_Index < 3 ? ", trying again" : ""))
        ClosePopups()
    }
    return false
}

StartNightmare() {
    global nightmareStarted, nightmareFloor
    Step("lobby: going to Nightmare (" NightmareKindName() ")")
    Stale()
    if NightmareStartUp()
        return NightmareGo()
    if NightmareSurvival() && NightmareSurvUp(&hx, &hy)
        return NightmareHostLobby(hx, hy)
    if !NightmareStadiumUp(&cx, &cy, &fl) {
        AddLog("In the lobby, going to Nightmare (" NightmareKindName() ")")
        if !NightmarePickerColours() {
            Clk(400, 340), Clk(400, 390)
            CloseChat()
            ClosePopups()
        }
        if !NightmareToPicker(&sx, &sy, &vx, &vy)
            return NightmareFail("entry", "couldn't open 'Select Mode:' (Play)")
        if NightmareSurvival() {
            Step("Nightmare: Survival Mode")
            Clk(vx, vy)
            hx := 398, hy := 400
            if !WaitFor(() => (Stale(), NightmareSurvUp(&hx, &hy)), 5000, 300)
                return NightmareFail("survival", "the Survival Mode window (Host Lobby) didn't open after Survival Mode")
            return NightmareHostLobby(hx, hy)
        }
        Step("Nightmare: Stadium Fight")
        Clk(sx, sy)
        if !WaitFor(() => (Stale(), NightmareStadiumUp(&cx, &cy, &fl)), 5000, 300)
            return NightmareFail("stadium", "the Heaven's Stadium window didn't open after Stadium Fight")
    }
    nightmareFloor := fl
    Step("Nightmare: Climb Floor" (fl != "" ? " " fl : ""))
    Clk(cx, cy)
    if !WaitFor(() => (Stale(), NightmareStartUp() || FoolJoinUp() || OpenPortalRow()), 5000, 250)
        return NightmareFail("climb", "'Game will begin soon...' (Start) didn't show after Climb Floor")
    return NightmareGo()
}

NightmareGo() {
    global nightmareStarted
    Wait(400)
    Step(NightmareSurvival() ? "starting Survival Mode" : "starting Heaven's Stadium")
    t0 := A_TickCount, goneSince := 0
    loop {
        Stale()
        if OpenPortalFriends()
            continue
        if FoolJoinUp()
            PlayHere(), goneSince := 0
        else if NightmareStartUp()
            StartClick(), goneSince := 0
        else if !goneSince
            goneSince := A_TickCount
        else if A_TickCount - goneSince >= 2000
            break
        if A_TickCount - t0 > 60000 {
            AddLog("Heaven's Stadium didn't start within a minute. Trying again")
            SaveDebugShot("nightmare_start")
            if PadCancelUp()
                Clk(401, 525)
            Wait(1500)
            return false
        }
        Wait(goneSince ? 300 : 1500)
    }
    nightmareStarted++
    AddLog("Heaven's Stadium" (nightmareFloor != "" ? " floor " nightmareFloor : "") " started (" nightmareStarted " this session)")
    LoadStage()
    return true
}

NightmareFail(kind, why) {
    AddLog("Nightmare: " why ". Send Logs\nightmare_" kind "_....bmp in Discord")
    SaveDebugShot("nightmare_" kind)
    Stale()
    if PadCancelUp()
        Clk(401, 525)
    else if NightmareStadiumUp()
        Clk(529, 207)
    else if NightmarePickerColours()
        Clk(590, 200)
    else if NightmareSurvival() && NightmareSurvUp()
        Clk(603, 198)
    Wait(1500)
    return false
}

NIGHTMARE_CLICK_DY() => 6

NightmareHordesStep(i, st) {
    i := IsInteger(i) ? "Step " i : i
    if !NightmareMode() {
        AddLog(i ": Auto Hordes is only in Nightmare mode, skipping")
        return
    }
    name := st.count = 3 ? "Yes" : st.count = 1 ? "No" : "Ask", cx := st.count = 3 ? 616 : st.count = 1 ? 496 : 557
    isOn := () => ColorShare(cx - 20, 64, cx + 20, 80, IsReddish) >= 0.35
    if isOn() {
        AddLog(i ": Auto Hordes is already on " name)
        return
    }
    loop 3 {
        Clk(cx, 72)
        Wait(500)
        if isOn() {
            AddLog(i ": pressed " name " next to Auto Hordes")
            return
        }
    }
    AddLog(i ": pressed " name " next to Auto Hordes 3 times, didn't see it turn red (Auto Hordes row not on screen?)")
}
global nightmareAsked := false
NightmareAskStart() {
    global nightmareAsked := true
    Step("Nightmare: pressing No next to Auto Hordes")
    NightmareHordesStep("No at the start", {count: 1})
}

NIGHTMARE_CHARMS() => [[40, 523], [87, 523], [134, 523]]

global nightmareCharms := []
NightmareCharmStep(i, st) {
    global nightmareCharms
    if !NightmareMode() {
        AddLog("Step " i ": charms are only in Nightmare mode, skipping")
        return
    }
    Step("build order: clicking charm " st.slot)
    NightmareCharmClick(st.slot)
    if !(st.HasOwnProp("rep") && st.rep)
        return
    keep := []
    for c in nightmareCharms
        if c.slot != st.slot
            keep.Push(c)
    keep.Push({slot: st.slot, gap: st.count, next: A_TickCount + st.count * 1000, stage: stageStart, clicks: 1})
    nightmareCharms := keep
    NightmareTimersShow()
}

NightmareTimersShow() {
    global nightmareCharms, nightmareWalls
    list := []
    for c in nightmareCharms
        list.Push(["Charm " c.slot, c.next - A_TickCount, c.gap * 1000, c.clicks])
    if IsObject(nightmareWalls)
        list.Push(["Wall replace", nightmareWalls.next - A_TickCount, nightmareWalls.gap * 1000, nightmareWalls.rounds])
    UI("timers", list)
}

NightmareCharmClick(n) {
    p := NIGHTMARE_CHARMS()[ClampInt(n, 1, 3, 1)]
    Clk(p[1], p[2])
}

NightmareCharmTick() {
    global nightmareCharms
    NightmareWallsTick()
    if !nightmareCharms.Length
        return
    if !stageActive
        return
    due := false
    for c in nightmareCharms
        due := due || A_TickCount >= c.next
    if !due
        return
    if (res := NightmareVictoryDefeat()) != "" {
        NightmareCharmStop(res " showed")
        return
    }
    for c in nightmareCharms {
        if A_TickCount < c.next
            continue
        c.clicks++
        Step("charm " c.slot ": click " c.clicks " (every " c.gap " s until VICTORY / DEFEAT)")
        NightmareCharmClick(c.slot)
        c.next := A_TickCount + c.gap * 1000
    }
    NightmareTimersShow()
}

global nightmareWalls := ""
NightmareWallsStep(i, st) {
    global nightmareWalls
    if !NightmareMode() {
        AddLog("Step " i ": Walls are only in Nightmare mode, skipping")
        return
    }
    if !NmMySpots("Wall", true).Length {
        AddLog("Step " i ": no Wall spots picked (Custom > Nightmare > My defense spots), skipping")
        return
    }
    rep := st.HasOwnProp("rep") && st.rep
    n := NightmareWallsPlace(rep ? "every " st.count " s" : "step " i)
    nightmareWalls := rep ? {gap: st.count, next: A_TickCount + st.count * 1000, rounds: 1, empty: n < 0} : ""
    NightmareTimersShow()
}

NightmareWallsPlace(why, quiet := false) => NightmareSpotsPlace("Wall", why, quiet)
NightmareDefItem(name) {
    for d in NIGHTMARE_DEFENSES()
        if d[2] = name
            return d
    return ""
}
NightmareSpotsPlace(name, why, quiet := false) {
    it := NightmareDefItem(name)
    spots := NmMySpots(name, true)
    lbl := name = "Wall" ? "Walls" : name
    if !NightmareDefLeft(it[4]) {
        if !quiet
            AddLog(lbl " (" why "): none left, waiting")
        return -1
    }
    baseRed := NightmareRedZones().Count
    ok := 0, tried := 0, list := ""
    for s in spots {
        if !NightmareDefLeft(it[4]) || StageOver()
            break
        Step(lbl " (" why "): your " name " spot " A_Index " at " s[1] "," s[2] (s[3] && NmTurns(name) ? ", turned " s[3] "x" : ""))
        NightmareDefPick(it, s[3])
        Wait(250)
        Clk(s[1], s[2])
        Wait(350)
        held := NightmareRedZones().Count >= baseRed + 5
        Keys("q")
        Wait(250)
        Stale()
        tried++
        if !held
            ok++, list .= (list = "" ? "" : ", ") A_Index
        seen := false
        for q in nmDefSpots
            seen := seen || q[1] = s[1] && q[2] = s[2]
        if !seen
            nmDefSpots.Push([s[1], s[2]])
    }
    AddLog(lbl " (" why "): " ok "/" tried " went down on your " name " spots" (list != "" ? " (spot " list ")" : "")
        . (NightmareDefLeft(it[4]) ? "" : ", none left now"))
    return ok
}

NightmareRotTest(name) {
    global nmTurn
    if !(it := NightmareDefItem(name))
        return [false, "No defense item called " name]
    Keys("q"), Wait(250)
    if !NightmareDefLeft(it[4])
        return [false, name ": none left (its card is greyed out), nothing to pick up"]
    spots := NmMySpots(name, true)
    x := spots.Length ? spots[1][1] : 400, y := spots.Length ? spots[1][2] : 300
    FocusRoblox()
    RbxMove(x, y)
    Wait(200)
    NightmareDefPick(it)
    Wait(400)
    RbxMove(x, y)
    Wait(300)
    tag := "nm_rot_" StrReplace(name, " ", "") "_" FormatTime(, "yyyyMMdd_HHmmss")
    NightmareRotPic(tag, 0)
    prev := NightmareRotSample(x, y), n := NM_SPOT_TURNS(), changed := 0, list := ""
    try {
        loop n {
            Step("DeBug rotation: " name ", R press " A_Index " of " n)
            Keys("r")
            nmTurn := Mod(nmTurn + 1, n)
            Wait(1000)
            cur := NightmareRotSample(x, y)
            d := NightmareRotDiff(prev, cur), prev := cur
            changed += d >= 3
            list .= (A_Index > 1 ? ", " : "") A_Index ": " d "%"
            NightmareRotPic(tag, A_Index)
        }
    } finally {
        Keys("q")
        Wait(250)
    }
    txt := name ": R pressed " n "x at " x "," y (spots.Length ? " (its spot 1)" : " (the middle, no spots picked)")
        . ", the item in hand looked different after " changed " of them (changed around the pointer: " list ")"
        . ". Pictures: Logs\" tag "_0-" n ".bmp"
    if changed < n
        txt .= changed ? ". A press that changed little: the turn may be small (45°?) or the item round" : ". Nothing changed: R didn't turn it (not in hand? the game window not focused?)"
    return [changed = n, txt]
}
NightmareRotSample(x, y) {
    out := []
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Stale(), Fresh()
        scr := FindText()
        yy := y - 70
        while yy <= y + 70 {
            xx := x - 70
            while xx <= x + 70 {
                out.Push(scr.GetColor(ox + xx, oy + yy, 0))
                xx += 4
            }
            yy += 4
        }
    }
    return out
}
NightmareRotDiff(a, b) {
    if !a.Length || a.Length != b.Length
        return 0
    n := 0
    for i, c in a {
        d := b[i]
        n += Abs(((c >> 16) & 0xFF) - ((d >> 16) & 0xFF)) > 40 || Abs(((c >> 8) & 0xFF) - ((d >> 8) & 0xFF)) > 40 || Abs((c & 0xFF) - (d & 0xFF)) > 40
    }
    return Round(n * 100 / a.Length)
}
NightmareRotPic(tag, i) {
    try {
        DirCreate A_ScriptDir "\Logs"
        WinGetClientPos &ox, &oy, &cw, &ch, RBX
        FindText().SavePic(A_ScriptDir "\Logs\" tag "_" i ".bmp", ox, oy, ox + cw - 1, oy + ch - 1, 1)
    }
}
NightmareRotPlaceTest(name) {
    if !NightmareDefItem(name)
        return [false, "No defense item called " name]
    if !(spots := NmMySpots(name, true)).Length
        return [false, name ": no spots picked in My defense spots"]
    Keys("q"), Wait(250)
    turned := 0
    for s in spots
        turned += s[3] > 0
    n := NightmareSpotsPlace(name, "DeBug")
    return n < 0 ? [false, name ": none left (its card is greyed out)"]
        : [n > 0, name ": " n "/" spots.Length " went down (" turned " of the spots turned). The log has each spot"]
}

NightmareWallsTick() {
    global nightmareWalls
    if !IsObject(nightmareWalls) || !stageActive || A_TickCount < nightmareWalls.next
        return
    if (res := NightmareVictoryDefeat()) != "" {
        NightmareCharmStop(res " showed")
        return
    }
    w := nightmareWalls
    n := NightmareWallsPlace("every " w.gap " s", w.empty)
    if IsObject(nightmareWalls) {
        w.rounds += n >= 0, w.empty := n < 0
        w.next := A_TickCount + w.gap * 1000
    }
    NightmareTimersShow()
}

NightmareVictoryDefeat() {
    if Det("Victory")
        return "VICTORY"
    if Det("Defeat")
        return "DEFEAT"
    if NightmareExtraUp()
        return "VICTORY"
    k := TitleColour()
    return k = "win" ? "VICTORY" : k = "loss" ? "DEFEAT" : ""
}

NightmareCharmStop(why := "") {
    global nightmareCharms, nightmareWalls
    if IsObject(nightmareWalls) && why != ""
        AddLog("Walls: stopped placing, " why " (placed " nightmareWalls.rounds " time" (nightmareWalls.rounds = 1 ? "" : "s") ")")
    nightmareWalls := ""
    if why != ""
        for c in nightmareCharms
            AddLog("Charm " c.slot ": stopped clicking, " why " (clicked " c.clicks " time" (c.clicks = 1 ? "" : "s") ")")
    nightmareCharms := []
    NightmareTimersShow()
}

NightmareFtOff(&dx, &dy) {
    dx := 0, dy := 0
    try {
        WinGetPos &wx, &wy, , , RBX
        WinGetClientPos &cx, &cy, , , RBX
        dx := wx - CAP_X - cx, dy := wy - CAP_Y - cy
    }
}

NightmareNextPic(&x := 0, &y := 0) {
    static pat := "|<Next Floor>*200$112.X6ACA0SDz07XkkkEsTyA0lss3szw0SD7X7VXzss303kTXzkzswSAT6DzXkA0S0yDz7zXlslsMzyDUkzk1szwTy733V3Xzsy3U723UzlzsC0S0CDzXwD0QQD1z7zkw3w1szzDtz3vxyDyTzXwzwTbzs"
    NightmareFtOff(&dx, &dy)
    if !FT(&x, &y, 300 - dx, 80 - dy, 640 - dx, 180 - dy, 0.15, 0.15, pat)
        return false
    x += dx - 3, y += dy + NIGHTMARE_CLICK_DY()
    return true
}
NightmareReplayPic(&x := 0, &y := 0) {
    static pat := "|<Replay>*200$70.k0MMsEss8QQT033XXVXXlklw0A0CD6CD7W7ksk1ssMswS0z7VXzVXXVVw3wT60C0C307sTlwQ0s1sC0TVzbvwDWTtwNyDzzzzyDzzzzszzzzzszzzzz7zzzzzXzzzzwTzzzzyDzzzzVzzzzztzzzzzjy"
    NightmareFtOff(&dx, &dy)
    if !FT(&x, &y, 300 - dx, 80 - dy, 640 - dx, 180 - dy, 0.15, 0.15, pat)
        return false
    x += dx, y += dy + NIGHTMARE_CLICK_DY()
    return true
}
NightmareReplayKeysPic(&x := 0, &y := 0) {
    static pat := "|<Replay Keys>*200$50.UA16Nnb9s3DlaQtkSQlwNX4SDba30QM7XtvkkTz9tzzzwzzzyTzzzDzzzDzzzvzzzvy"
    NightmareFtOff(&dx, &dy)
    if !FT(&x, &y, 300 - dx, 80 - dy, 640 - dx, 180 - dy, 0.15, 0.15, pat)
        return false
    x += dx + 40, y += dy + NIGHTMARE_CLICK_DY()
    return true
}
NightmareRetryPic(&x := 0, &y := 0) {
    static pat := "|<Retry>*200$55.k0MMwT7sQM0MQSDXy4A0A0D7lzWC760DXszk77VXzlwTw7Xsk1sCDy3lwQ0w77zXwzTVzXbzlzzzzzzzzkzzzzzzzzszzzzzzzzsTzzzzzzzwTzzzzzzzzDk"
    NightmareFtOff(&dx, &dy)
    if !FT(&x, &y, 300 - dx, 80 - dy, 640 - dx, 180 - dy, 0.15, 0.15, pat)
        return false
    x += dx, y += dy + NIGHTMARE_CLICK_DY()
    return true
}
NightmareLobbyPic(&x := 0, &y := 0) {
    static pat := "|<Return to lobby>*200$146.lsk30Msk60Ds3U7wS0Q0M0lsw0AQQyCATXXzbllz733766CAT0667DXX7swztwSDllsllXnl7k1U3nsslyDDyT7XwQSAQMww3wSAzwyCATXnzbllz733766DUz7X0D3U37swzsS0Tls1k1U3sTlss3kQ0lyDDy3UDw70w0s1z7wzTVzDnCTbnztyDzVwzAyNznzzzzzzzzzzzzzzzzzzzzzzzszzzzzzzzzzzzzzzzzzzzzzzyDzzzzzzzzzzzzzzzzzzzzzzz7zzzzzzzzzzzzzzzzzzzzzzzvzU"
    NightmareFtOff(&dx, &dy)
    if !FT(&x, &y, 120 - dx, 80 - dy, 480 - dx, 180 - dy, 0.15, 0.15, pat)
        return false
    x += dx, y += dy + NIGHTMARE_CLICK_DY()
    return true
}
NightmareEndPic() => NightmareNextPic() || NightmareReplayPic() || NightmareReplayKeysPic() || NightmareRetryPic() || NightmareLobbyPic()

global nightmareBtn := "Next Floor"

NightmareNextAt(&bx, &by, &how := "") {
    global nightmareBtn
    Stale()
    how := "picture", nightmareBtn := "Next Floor"
    if NightmareSurvival() && NightmareReplayKeysPic(&bx, &by) {
        nightmareBtn := "Replay"
        return true
    }
    if NightmareNextPic(&bx, &by)
        return true
    if NightmareReplayPic(&bx, &by) {
        nightmareBtn := "Replay"
        return true
    }
    if NightmareReplayKeysPic(&bx, &by) {
        nightmareBtn := "Replay"
        return true
    }
    if NightmareRetryPic(&bx, &by) {
        nightmareBtn := "Retry"
        return true
    }
    how := "its word"
    if OcrFindWord(380, 85, 220, 75, "i)^\W*(next|f[l1I|]oor)\W*$", &bx, &by) {
        by := Max(by, 129)
        return true
    }
    if OcrFindWord(380, 85, 220, 75, "i)^\W*r[e3]p[l1I|]ay\W*$", &bx, &by) {
        by := Max(by, 129), nightmareBtn := "Replay"
        return true
    }
    if OcrFindWord(380, 85, 220, 75, "i)^\W*r[e3]tr[yv]\W*$", &bx, &by) {
        by := Max(by, 129), nightmareBtn := "Retry"
        return true
    }
    nightmareBtn := "Next Floor / Replay / Retry"
    how := "the button colours"
    if FindOpenDungeon(&bx, &by) {
        by := Max(by, 129)
        return true
    }
    how := "its usual spot"
    if ColorShare(430, 112, 540, 136, IsYellowish) >= 0.2 && ColorShare(300, 112, 390, 136, (r, g, b) => g >= 170 && r <= 150 && b <= 120) >= 0.2 {
        bx := 486, by := 130
        return true
    }
    how := ""
    return false
}

NightmareEndUp() => (Stale(), NightmareEndPic() || NightmareWaitingUp() || Det("EndScreen") || FindOpenDungeon(&bx, &by))
NightmareWaitingUp() => OcrFindWord(240, 145, 330, 40, "i)^\W*(wa[il1|]t[il1|]ng|p[l1I|]ayers\W*)", &wx, &wy)

NightmareWaitNext(ms) {
    t0 := A_TickCount, since := 0
    while A_TickCount - t0 < ms {
        Stale()
        if Det("Lobby")
            return "lobby"
        if NightmareEndUp()
            since := 0
        else if !since
            since := A_TickCount
        else if A_TickCount - since >= 3000
            return "gone"
        Wait(500)
    }
    return ""
}

NightmareEnd() {
    global nightmareFloor
    what := lastResult = "win" ? "won" : lastResult = "loss" ? "lost" : "round over"
    if ChallengeLeave()
        return
    surv := NightmareSurvival()
    AddLog((surv ? "Survival Mode: " what ", closing the popups, then Replay"
        : "Heaven's Stadium" (nightmareFloor != "" ? " floor " nightmareFloor : "") ": " what ", closing the popups, then Next Floor"))
    how := "", toldLook := false
    Step("Nightmare: closing popups")
    loop 3 {
        ClickAway()
        Wait(600)
    }
    t0 := A_TickCount, seen := false, lastGone := 0, toldMin := 0
    loop {
        if seen := NightmareNextAt(&bx, &by, &how)
            break
        Stale()
        if Det("Lobby")
            return
        if CheckConnection()
            return
        if A_TickCount - t0 >= 3000 && !toldLook {
            toldLook := true
            AddLog("Nightmare: " (surv ? "Replay" : "Next Floor") " not found yet (picture, word, colours), still clicking popups away")
            SaveDebugShot("nightmare_nonext")
        }
        if (mins := (A_TickCount - t0) // 60000) > toldMin {
            toldMin := mins
            AddLog("Nightmare: still looking for " (surv ? "Replay" : "Next Floor / Replay / Retry") " (" mins " min), not going to the lobby")
        }
        if A_TickCount - t0 >= 15000 && A_TickCount - lastGone >= 30000 {
            lastGone := A_TickCount
            if (w := NightmareWaitNext(3500)) = "gone" {
                AddLog(surv ? "Survival Mode: the results went by themselves, playing again" : "Heaven's Stadium: the results went by themselves, playing the next floor")
                LoadStage()
                return
            }
            if w = "lobby"
                return
            continue
        }
        ClickAway()
        Wait(700)
    }
    CountNmLoot(true)
    wt := NightmareWaitingText(), party := RegExMatch(wt, "(\d+)\s*/\s*(\d+)", &wm) && Integer(wm[2]) > 1
    what := "", clicks := 0, t1 := A_TickCount, toldMin := 0
    loop {
        clicks++
        Step("Nightmare: " nightmareBtn (clicks > 1 ? " (try " clicks ")" : ""))
        if clicks <= 3 || !Mod(clicks, 10)
            AddLog("Nightmare: clicking " nightmareBtn " at " bx "," by " (found by " how ")" (clicks > 1 ? ", try " clicks : ""))
        SaveDebugShot("nightmare_nextclick")
        Clk(bx, by)
        RbxMove(637, 528)
        Step("Nightmare: waiting for the next " (surv ? "round" : "floor") (party ? " (the party's votes)" : ""))
        if (what := NightmareWaitNext(party ? 60000 : 8000)) != ""
            break
        if CheckConnection()
            return
        if (mins := (A_TickCount - t1) // 60000) > toldMin {
            toldMin := mins
            AddLog("Nightmare: still on the results " mins " min after " nightmareBtn ", pressing it again (not going to the lobby)")
        }
        while !NightmareNextAt(&bx, &by, &how) {
            if (what := NightmareWaitNext(3500)) != ""
                break 2
            if CheckConnection()
                return
            ClickAway()
            Wait(700)
        }
    }
    if what = "lobby"
        return
    if lastResult = "win" && IsInteger(nightmareFloor) && nightmareBtn = "Next Floor"
        nightmareFloor := nightmareFloor + 1
    AddLog(surv ? "Survival Mode: replaying" : "Heaven's Stadium" (nightmareFloor != "" ? " floor " nightmareFloor : "") ": the next floor started")
    LoadStage()
}

NightmareToLobby() {
    Step("Nightmare: Return to lobby")
    if NightmareLobbyPic(&bx, &by) || OcrFindWord(200, 85, 220, 75, LobbyWordRe(), &bx, &by) {
        Clk(bx, by)
        Wait(800)
    }
    BackToLobby()
}

STADIUM_MAP() => "Heaven's Stadium"

NightmareTestNext() {
    before := NightmareWaitingText()
    if !NightmareNextAt(&bx, &by, &how)
        return [false, "Next Floor not found (picture, word, colours)" (before != "" ? ". On screen: " before : "")]
    Clk(bx, by)
    RbxMove(637, 528)
    Wait(1200)
    Stale()
    after := NightmareWaitingText()
    return [true, "Clicked " bx "," by " (found by " how ")"
        . (before != "" || after != "" ? ". Before: " (before != "" ? before : "?") ", after: " (after != "" ? after : "?") : "")]
}

NightmareWaitingText() {
    for tf in [{scale: 2, grayscale: true}, {scale: 2, grayscale: true, invertcolors: true}] {
        try {
            WinGetClientPos &ox, &oy, , , RBX
            t := Trim(RegExReplace(OCR.FromRect(ox + 240, oy + 145, 330, 40, OcrLang(), tf).Text, "\s+", " "))
            if RegExMatch(t, "i)wa[il1|]t|p[l1I|]ayers")
                return SubStr(t, 1, 40)
        }
    }
    return ""
}

NIGHTMARE_DEFENSES() => [["nmWall", "Wall", "7", 1], ["nmSniper", "Sniper Tower", "", 6], ["nmDecoy", "Decoy", "8", 2],
    ["nmMine", "Landmine", "9", 3], ["nmCannon", "Cannon", "0", 4], ["nmGummy", "Gummy", "-", 5]]

NightmareDefPick(it, turn := 0) {
    if it[3] != ""
        Keys(it[3])
    else {
        NightmareDefCard(it[4], &x, &y)
        Clk(x + 19, y + 19)
    }
    Wait(1000)
    ; only the Cannon's and the Gummy's facing matters: the other items go down as they come,
    ; with no R presses (a turn saved on their spots is ignored)
    if NmTurns(it[2])
        NightmareTurnTo(it[2], turn)
}

NmTurns(name) => name = "Cannon" || name = "Gummy"

global nmTurn := 0, nmTurnWin := 0
NightmareTurnTo(name, want) {
    global nmTurn, nmTurnWin
    n := NM_SPOT_TURNS()
    try win := WinExist(RBX)
    catch
        win := 0
    if win != nmTurnWin
        nmTurn := 0, nmTurnWin := win
    have := nmTurn
    press := Mod(Mod(want, n) - have + n, n)
    loop press {
        Keys("r")
        nmTurn := Mod(have + A_Index, n)
        Wait(1000)
    }
    if press
        AddLog("Nightmare: " name " turned " press "x (the defenses' turn was " have ", now " Mod(want, n) ")")
    return press
}

NightmareDefCard(n, &x, &y) {
    x := [21, 68, 115][Mod(n - 1, 3) + 1], y := 323 + 48 * ((n - 1) // 3)
}
NightmareDefOrange(n) {
    NightmareDefCard(n, &x, &y)
    hits := 0, total := 0
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Fresh()
        scr := FindText()
        py := y + 22
        while py <= y + 37 {
            px := x + 12
            while px <= x + 37 {
                col := scr.GetColor(ox + px, oy + py, 0) & 0xFFFFFF
                r := (col >> 16) & 0xFF, g := (col >> 8) & 0xFF, b := col & 0xFF
                hits += r > 200 && g > 110 && b < 90, total++
                px += 2
            }
            py += 2
        }
    }
    return total ? hits / total : 0
}
NightmareDefLeft(n) => NightmareDefOrange(n) >= 0.06

NightmareDefenses(only := "", mark := 0) {
    items := []
    for it in NIGHTMARE_DEFENSES()
        if only != "" ? it[2] = only : cfg.Get(it[1], 0)
            items.Push(it)
    if !items.Length
        return [false, "No defense items switched on (ModeConfig > Nightmare > Defense)"]
    funnelTxt := ""
    if only = "" && cfg.Get("nmWallFunnel", 0)
        for i, it in items
            if it[2] = "Wall" {
                items.RemoveAt(i)
                r := NightmareDefLeft(it[4]) ? NightmareWallFunnel() : [0, "none left"]
                funnelTxt := "Funnel Walls " r[2]
                if !items.Length
                    return [r[1] > 0, funnelTxt]
                break
            }
    own := Map(), allOwn := true
    for it in items {
        ms := NmMySpots(it[2])
        if ms.Length
            own[it[2]] := ms
        else
            allOwn := false
    }
    Step("Nightmare: finding the enemy path for the defenses")
    spots := NightmarePathSpots(40)
    red := Map()
    if !spots.Length && allOwn
        AddLog("Nightmare: no pink path seen, every defense uses your picked spots")
    else if !spots.Length && own.Count && only = "" {
        keep := []
        for it in items
            if own.Has(it[2])
                keep.Push(it)
        items := keep
        AddLog("Nightmare: no pink path seen, only the defenses with picked spots go down")
        SaveDebugShot("nightmare_path")
    }
    else if !spots.Length && only = "Wall"
        AddLog("Nightmare: no pink path seen, the Walls use only the white lines")
    else if !spots.Length {
        AddLog("Nightmare: no enemy path seen on screen, the defenses aren't placed this round. Send Logs\nightmare_path_....bmp in Discord")
        SaveDebugShot("nightmare_path")
        return [false, "No enemy path seen on screen (pink stripes)"]
    }
    Stale()
    done := funnelTxt, used := Map(), skipped := 0, out := 0, decoys := [], pool := "", mines := []
    allRandom := cfg.Get("nmDecoyAllRandom", 0)
    placed := [], refilled := 0, missed := 0
    tried := [], pathReads := 1
    baseRed := NightmareRedZones().Count
    wallSpots := [], wallTried := [], wallLog := "", wallHeld := false, wallReads := 0
    for it in items
        if it[2] = "Wall" && !own.Has("Wall") && NightmareDefLeft(it[4]) {
            wallSpots := NightmareWallScan(&wallDots), wallHeld := true, wallReads := 1
            list := ""
            for i, p in wallSpots
                list .= (i > 1 ? ", " : "") i " " p[1] "," p[2]
            AddLog("Nightmare: " wallSpots.Length " Wall spots on the white lines (Wall in hand, nearest the core first): " (list = "" ? "none" : list))
            if mark
                NightmareMarkSpots(wallDots, wallSpots, mark)
            break
        }
    for it in items {
        if !NightmareDefLeft(it[4]) {
            done .= (done = "" ? "" : ", ") it[2] " none left"
            continue
        }
        if own.Has(it[2]) {
            put := 0, ok := 0
            for s in own[it[2]] {
                if !NightmareDefLeft(it[4])
                    break
                Step("Nightmare: " it[2] " (" (it[3] = "" ? "card " it[4] : it[3]) ") on your spot " A_Index " at " s[1] "," s[2])
                NightmareDefPick(it, s[3])
                Wait(250)
                Clk(s[1], s[2])
                Wait(350)
                held := NightmareRedZones().Count >= baseRed + 5
                if held
                    missed++
                else
                    placed.Push([s[1], s[2]]), ok++
                AddLog("Nightmare: " it[2] " on your spot " A_Index " (" s[1] "," s[2] (s[3] ? ", turned " s[3] "x" : "") "): " (held ? "stayed in hand" : "went down"))
                Keys("q")
                Wait(250)
                Stale()
                tried.Push([s[1], s[2]]), nmDefSpots.Push([s[1], s[2]])
                if !nightmareAsked && !manualRun && cfg.Get("nmAskStart", 0) && !Det("VoteStart") {
                    AddLog("Nightmare: the start vote is gone with defenses still to place, pressing No first")
                    NightmareAskStart()
                }
                put++
            }
            done .= (done = "" ? "" : ", ") it[2] " " ok "/" put " on your spots" (NightmareDefLeft(it[4]) ? " (still some left)" : ", none left")
            continue
        }
        put := 0, tries := 0
        while tries < 15 {
            tries++
            if it[2] = "Decoy" {
                NightmareDefPick(it)
                Wait(400)
                Stale()
                red := NightmareRedTiles()
            }
            s := 0, sk := 0, best := -1
            if it[2] = "Decoy" && allRandom {
                if !IsObject(pool) {
                    pool := NightmareDecoyPool()
                    AddLog("Nightmare: Random Decoys, picking from " pool.Length " points on the path")
                }
                free := []
                for p in pool
                    if !NightmareInRed(red, p[1], p[2]) && !NightmareNearAny(decoys, p, 35) && !NightmareNearUsed(used, spots, p, 35)
                        free.Push(p)
                if free.Length
                    s := free[Random(1, free.Length)], sk := "r" s[1] "," s[2]
            }
            if it[2] = "Decoy" && !decoys.Length && !IsObject(s) && cfg.Get("nmDecoyRandom", 0) {
                free := []
                for k, p in spots
                    if !used.Has(k) && !NightmareInRed(red, p[1], p[2])
                        free.Push(k)
                if free.Length
                    sk := free[Random(1, free.Length)], s := spots[sk]
            }
            if it[2] = "Landmine" && (m := NightmareMineSpot(mines, tried))
                s := m, sk := "m" m[1] "," m[2]
            if it[2] = "Wall" {
                if !wallHeld && wallReads {
                    NightmareDefPick(it)
                    Wait(400)
                    wallSpots := NightmareWhiteLineSpots(40), wallHeld := true, wallReads++
                }
                for k, p in wallSpots
                    if !NightmareNearAny(placed, p, 35) && !NightmareNearAny(wallTried, p, 20) {
                        s := p, sk := "w" k
                        break
                    }
            }
            for k, p in (IsObject(s) ? [] : spots) {
                if used.Has(k)
                    continue
                if allRandom && NightmareNearAny(decoys, p, 35)
                    continue
                if it[2] = "Decoy" && NightmareInRed(red, p[1], p[2]) {
                    skipped++
                    continue
                }
                if it[2] != "Decoy" || !decoys.Length {
                    s := p, sk := k
                    break
                }
                d := 999999
                for q in decoys
                    d := Min(d, (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2)
                if d > best
                    best := d, s := p, sk := k
            }
            if IsObject(s) {
                used[sk] := 1
                if it[2] = "Decoy"
                    decoys.Push(s)
                if it[2] = "Landmine"
                    mines.Push(s)
            }
            if !IsObject(s) && !refilled && !(it[2] = "Decoy" && allRandom) {
                refilled := 1, added := 0
                for p in NightmarePathSpots(80, 20) {
                    if NightmareNearAny(placed, p, 20)
                        continue
                    dup := false
                    for k, q in spots
                        if !used.Has(k) && (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < 400 {
                            dup := true
                            break
                        }
                    if !dup
                        spots.Push([p[1], p[2]]), added++
                }
                AddLog("Nightmare: path spots ran out at the " it[2] ", " added " more found 20 px apart")
                if added {
                    if it[2] = "Decoy"
                        Keys("q"), Wait(200)
                    tries--
                    continue
                }
            }
            if !IsObject(s) {
                AddLog("Nightmare: no more path spots for the " it[2] (it[2] = "Decoy" ? " (off the red tiles)" : ""))
                if it[2] = "Decoy" || (it[2] = "Wall" && wallHeld)
                    Keys("q"), wallHeld := false
                out := 1
                break
            }
            Step("Nightmare: " it[2] " (" (it[3] = "" ? "card " it[4] : it[3]) ") " (SubStr(sk, 1, 1) = "w" ? "on a white line" : "on the path") " at " s[1] "," s[2] "  (try " tries ")")
            if it[2] = "Wall" && wallHeld
                wallHeld := false
            else if it[2] != "Decoy" {
                NightmareDefPick(it)
                Wait(250)
            }
            Clk(s[1], s[2])
            Wait(350)
            held := NightmareRedZones().Count >= baseRed + 5
            if held
                missed++
            else
                placed.Push([s[1], s[2]])
            if it[2] = "Wall" {
                AddLog("Nightmare: Wall " put + 1 " at " s[1] "," s[2] (SubStr(sk, 1, 1) = "w" ? " (white line, " wallSpots.Length " spots on read " wallReads ")" : " (path)") ": " (held ? "stayed in hand" : "went down"))
                wallLog .= (wallLog = "" ? "" : ", ") (SubStr(sk, 1, 1) = "w" ? "line " : "path ") s[1] "," s[2] (held ? " x" : " ok")
                wallTried.Push([s[1], s[2]])
            }
            Keys("q")
            Wait(250)
            Stale()
            tried.Push([s[1], s[2]]), nmDefSpots.Push([s[1], s[2]])
            if !nightmareAsked && !manualRun && cfg.Get("nmAskStart", 0) && !Det("VoteStart") {
                AddLog("Nightmare: the start vote is gone with defenses still to place, pressing No first")
                NightmareAskStart()
            }
            fresh := refilled ? NightmarePathSpots(80, 20) : NightmarePathSpots(40)
            if fresh.Length {
                spots := fresh, used := Map(), pool := "", pathReads++
                for k, p in spots
                    if NightmareNearAny(tried, p, 20)
                        used[k] := 1
            }
            put++
            if !NightmareDefLeft(it[4])
                break
        }
        left := NightmareDefLeft(it[4])
        done .= (done = "" ? "" : ", ") it[2] " " put " tr" (put = 1 ? "y" : "ies") (left ? " (still some left)" : ", none left")
        if out
            break
    }
    AddLog("Nightmare: defenses on the enemy path before the start: " done
        . (missed ? " (" missed " click" (missed = 1 ? "" : "s") " where it stayed in hand)" : "")
        . (red.Count ? " (" red.Count " red tiles seen" (skipped ? ", the Decoy skipped " skipped " spots on them" : "") ")" : ""))
    return [true, done " (" spots.Length " path spots, path read " pathReads " time" (pathReads = 1 ? "" : "s") (wallLog != "" ? ", lines read " wallReads " time" (wallReads = 1 ? "" : "s") "; Walls: " wallLog : "") ")"]
}

NightmareMineSpot(mines, blocked) {
    dots := NightmarePathDots()
    if dots.Length < 20 && nightmarePathMem.Length
        dots := nightmarePathMem
    r := 90
    while r <= 330 {
        best := "", bestCos := 2, bestOff := 99
        for p in dots {
            dx := p[1] - 400, dy := p[2] - 290, d := Sqrt(dx ** 2 + dy ** 2)
            off := Abs(d - r)
            if off > 15 || NightmareNearAny(blocked, p, 35)
                continue
            worst := -1
            for q in mines {
                qx := q[1] - 400, qy := q[2] - 290, qd := Sqrt(qx ** 2 + qy ** 2)
                if qd > 0
                    worst := Max(worst, (dx * qx + dy * qy) / (d * qd))
            }
            if worst < bestCos - 0.001 || (Abs(worst - bestCos) <= 0.001 && off < bestOff)
                best := [p[1], p[2]], bestCos := worst, bestOff := off
        }
        if IsObject(best)
            return best
        r += 40
    }
    return ""
}

NightmareDecoyPool() {
    out := []
    dots := NightmarePathDots()
    if dots.Length < 20 && nightmarePathMem.Length
        dots := nightmarePathMem
    for p in dots
        if (p[1] - 400) ** 2 + (p[2] - 290) ** 2 >= 3600
            out.Push([p[1], p[2]])
    return out
}
NightmareNearAny(list, p, r) {
    for q in list
        if (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 < r ** 2
            return true
    return false
}
NightmareNearUsed(used, spots, p, r) {
    for k in used
        if IsInteger(k) && (p[1] - spots[k][1]) ** 2 + (p[2] - spots[k][2]) ** 2 < r ** 2
            return true
    return false
}

global nightmarePathMem := []

NightmareRememberPath() {
    global nightmarePathMem
    hits := NightmarePathDots()
    nightmarePathMem := hits.Length >= 20 ? hits : []
    AddLog("Nightmare: " (nightmarePathMem.Length ? "the enemy path remembered for this round (" hits.Length " dots)" : "no enemy path seen before the start, nothing remembered"))
    NightmareRememberNoUnit()
}

global nightmareNoUnitCells := Map()

NightmareRememberNoUnit() {
    global nightmareNoUnitCells
    zones := NightmareRedZones()
    held := ""
    if zones.Count < 5 {
        for i, sl in cfg["slots"]
            if sl.on && sl.count >= 1 && i <= 6 {
                held := i
                break
            }
        if held != "" {
            Keys(String(held))
            Wait(450)
            Stale()
            zones := NightmareRedZones()
            Keys("q")
            Wait(200)
        }
    }
    nightmareNoUnitCells := zones
    AddLog("Nightmare: " (zones.Count ? zones.Count " red no-units cells remembered" (held != "" ? " (with unit " held " in hand)" : "") : "no red no-units areas seen"))
}

NightmareRedZones() {
    cells := Map()
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Stale(), Fresh()
        scr := FindText()
        cy := 60
        while cy < 510 {
            cx := 30
            while cx < 770 {
                n := 0, h := 0, y := cy
                while y < cy + 10 {
                    x := cx
                    while x < cx + 10 {
                        c := scr.GetColor(ox + x, oy + y, 0)
                        n++, h += (((c >> 16) & 0xFF) >= 180 && ((c >> 8) & 0xFF) <= 30 && (c & 0xFF) <= 30)
                        x += 3
                    }
                    y += 3
                }
                if h * 2 >= n
                    cells[cx "," cy] := 1
                cx += 10
            }
            cy += 10
        }
    }
    return cells
}

NightmareNoUnit(x, y) {
    if !nightmareNoUnitCells.Count
        return false
    cx := 30 + (x - 30) // 10 * 10, cy := 60 + (y - 60) // 10 * 10
    loop 3 {
        ddy := (A_Index - 2) * 10
        loop 3
            if nightmareNoUnitCells.Has((cx + (A_Index - 2) * 10) "," (cy + ddy))
                return true
    }
    return false
}

NmPathPoly() {
    v := NmPathBoxText(cfg.Has("nmPathBox") ? cfg["nmPathBox"] : "")
    if v != "" {
        pts := []
        for e in StrSplit(v, "|") {
            f := StrSplit(e, ",")
            pts.Push([Integer(f[1]), Integer(f[2])])
        }
        return pts
    }
    return [[175, 70], [630, 70], [630, 470], [175, 470]]
}
NmPathBoxText(v) {
    v := Trim(String(v))
    pts := []
    if !InStr(v, "|") {
        f := StrSplit(v, ",", " ")
        if f.Length != 4
            return ""
        for x in f
            if !IsNumber(x)
                return ""
        a := Number(f[1]), b := Number(f[2]), c := Number(f[3]), d := Number(f[4])
        x1 := Min(a, c), x2 := Max(a, c), y1 := Min(b, d), y2 := Max(b, d)
        pts := [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]
    } else
        for e in StrSplit(v, "|") {
            f := StrSplit(e, ",", " ")
            if f.Length != 2 || !IsNumber(f[1]) || !IsNumber(f[2])
                return ""
            pts.Push([f[1], f[2]])
        }
    if pts.Length < 3 || pts.Length > 24
        return ""
    out := "", minX := 800, maxX := 0, minY := 600, maxY := 0
    for p in pts {
        x := Max(0, Min(800, Round(Number(p[1])))), y := Max(0, Min(600, Round(Number(p[2]))))
        minX := Min(minX, x), maxX := Max(maxX, x), minY := Min(minY, y), maxY := Max(maxY, y)
        out .= (out = "" ? "" : "|") x "," y
    }
    if maxX - minX < 20 || maxY - minY < 20
        return ""
    return out = "175,70|630,70|630,470|175,470" ? "" : out
}
NmPathCuts() {
    out := []
    v := NmPathCutText(cfg.Has("nmPathCut") ? cfg["nmPathCut"] : "")
    if v != ""
        for e in StrSplit(v, ";") {
            f := StrSplit(e, ",")
            out.Push([Integer(f[1]), Integer(f[2]), Integer(f[3]), Integer(f[4])])
        }
    return out
}
NmPathCutText(v) {
    out := "", n := 0
    for e in StrSplit(Trim(String(v)), ";") {
        f := StrSplit(e, ",", " ")
        if f.Length != 4 || n >= 8
            continue
        ok := true
        for x in f
            if !IsNumber(x)
                ok := false
        if !ok
            continue
        a := Number(f[1]), b := Number(f[2]), c := Number(f[3]), d := Number(f[4])
        x1 := Max(0, Min(790, Round(Min(a, c)))), y1 := Max(0, Min(590, Round(Min(b, d))))
        x2 := Min(800, Max(x1 + 10, Round(Max(a, c)))), y2 := Min(600, Max(y1 + 10, Round(Max(b, d))))
        out .= (out = "" ? "" : ";") x1 "," y1 "," x2 "," y2, n++
    }
    return out
}

NM_SPOT_ITEMS() => ["Wall", "Decoy", "Landmine", "Cannon", "Gummy", "Sniper Tower"]
NmMySpots(name, any := false) {
    out := []
    if !any && !cfg.Get("nmMySpots", 0)
        return out
    for e in StrSplit(NmSpotsText(cfg.Get("nmSpots", "")), "|") {
        i := InStr(e, "=")
        if !i || SubStr(e, 1, i - 1) != name
            continue
        for p in StrSplit(SubStr(e, i + 1), ";") {
            f := StrSplit(p, ",")
            out.Push([Integer(f[1]), Integer(f[2]), f.Length >= 3 ? Integer(f[3]) : 0])
        }
    }
    return out
}
NM_SPOT_TURNS() => 4
NmSpotsText(v) {
    out := ""
    for e in StrSplit(Trim(String(v)), "|") {
        i := InStr(e, "=")
        if !i || !IndexOf(NM_SPOT_ITEMS(), name := SubStr(e, 1, i - 1))
            continue
        list := "", n := 0
        for p in StrSplit(SubStr(e, i + 1), ";") {
            f := StrSplit(p, ",", " ")
            if f.Length < 2 || f.Length > 3 || !IsNumber(f[1]) || !IsNumber(f[2]) || n >= 20
                continue
            r := f.Length = 3 && IsNumber(f[3]) ? Mod(Mod(Round(Number(f[3])), NM_SPOT_TURNS()) + NM_SPOT_TURNS(), NM_SPOT_TURNS()) : 0
            list .= (list = "" ? "" : ";") Max(0, Min(800, Round(Number(f[1])))) "," Max(0, Min(600, Round(Number(f[2])))) (r ? "," r : ""), n++
        }
        if list != ""
            out .= (out = "" ? "" : "|") name "=" list
    }
    return out
}
NmSpotSaves(v) {
    out := "", n := 0
    for e in StrSplit(String(v), "~") {
        if !(p := InStr(e, ":")) || n >= 20
            continue
        name := SubStr(Trim(RegExReplace(SubStr(e, 1, p - 1), "[~:|=,;]", " ")), 1, 24)
        spots := NmSpotsText(SubStr(e, p + 1))
        if name = "" || spots = ""
            continue
        out .= (n++ ? "~" : "") name ":" spots
    }
    return out
}

NmPathRow(pts, y) {
    xs := []
    loop pts.Length {
        p := pts[A_Index], q := pts[Mod(A_Index, pts.Length) + 1]
        if (p[2] > y) != (q[2] > y) {
            xc := p[1] + (y - p[2]) * (q[1] - p[1]) / (q[2] - p[2])
            i := xs.Length + 1
            while i > 1 && xs[i - 1] > xc
                i--
            xs.InsertAt(i, xc)
        }
    }
    spans := []
    i := 1
    while i < xs.Length
        spans.Push([xs[i], xs[i + 1]]), i += 2
    return spans
}

NightmarePathDots() {
    dots := []
    pts := NmPathPoly(), cuts := NmPathCuts()
    minX := 800, maxX := 0, minY := 600, maxY := 0
    for p in pts
        minX := Min(minX, p[1]), maxX := Max(maxX, p[1]), minY := Min(minY, p[2]), maxY := Max(maxY, p[2])
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Stale(), Fresh()
        scr := FindText()
        y := minY
        while y <= maxY {
            spans := NmPathRow(pts, y + 0.5)
            x := minX
            while x <= maxX {
                inside := false
                for sp in spans
                    if x >= sp[1] && x <= sp[2] {
                        inside := true
                        break
                    }
                if inside
                    for ct in cuts
                        if x >= ct[1] && x <= ct[3] && y >= ct[2] && y <= ct[4] {
                            inside := false
                            break
                        }
                if inside {
                    c := scr.GetColor(ox + x, oy + y, 0)
                    r := (c >> 16) & 0xFF, g := (c >> 8) & 0xFF, b := c & 0xFF
                    if r >= 210 && g >= 90 && g <= 175 && b >= 100 && b <= 190 && r - b >= 50
                        dots.Push([x, y])
                }
                x += 3
            }
            y += 3
        }
    }
    return dots
}

NightmareWhiteLineDots() {
    dots := [], hit := Map()
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Stale(), Fresh()
        scr := FindText()
        y := 70
        while y <= 470 {
            x := 175
            while x <= 630 {
                c := scr.GetColor(ox + x, oy + y, 0)
                r := (c >> 16) & 0xFF, g := (c >> 8) & 0xFF, b := c & 0xFF
                if b >= 140 && g >= 105 && r >= 95 && b - r >= 20 && b - g >= 15 && b - r <= 85 && Abs(r - g) <= 35 {
                    L := (r + g + b) / 3
                    if (L - NightmareLum(scr, ox + x - 5, oy + y) >= 18 && L - NightmareLum(scr, ox + x + 5, oy + y) >= 18)
                    || (L - NightmareLum(scr, ox + x, oy + y - 5) >= 18 && L - NightmareLum(scr, ox + x, oy + y + 5) >= 18) {
                        dark := false
                        for d in [[-3, -3], [0, -3], [3, -3], [-3, 0], [3, 0], [-3, 3], [0, 3], [3, 3]]
                            if NightmareLum(scr, ox + x + d[1], oy + y + d[2]) < 35 {
                                dark := true
                                break
                            }
                        if !dark
                            hit[x "," y] := 1
                    }
                }
                x += 3
            }
            y += 3
        }
    }
    for k in hit {
        xy := StrSplit(k, ","), x := Integer(xy[1]), y := Integer(xy[2]), n := 0
        for d in [[0, 3], [0, -3], [0, 6], [0, -6], [3, 0], [-3, 0], [6, 0], [-6, 0], [3, 3], [-3, -3], [3, -3], [-3, 3]]
            if hit.Has((x + d[1]) "," (y + d[2]))
                n++
        if n >= 2
            dots.Push([x, y])
    }
    return dots
}
NightmareWallScan(&dots := "") {
    NightmareDefPick(NIGHTMARE_DEFENSES()[1])
    Wait(400)
    Stale()
    dots := NightmareWhiteLineDots()
    return NightmareWhiteLineSpots(40, , , dots)
}
NightmareLum(scr, x, y) {
    c := scr.GetColor(x, y, 0)
    return (((c >> 16) & 0xFF) + ((c >> 8) & 0xFF) + (c & 0xFF)) / 3
}
NightmareWhiteLineSpots(need, gap := 35, minD := 60, dots := "") {
    s := ""
    if !IsObject(dots)
        dots := NightmareWhiteLineDots()
    for i, p in dots {
        d := Sqrt((p[1] - 400) ** 2 + (p[2] - 290) ** 2)
        if d >= minD
            s .= Format("{:06d}", Round(d * 10)) "|" i "`n"
    }
    spots := []
    if s = ""
        return spots
    for ln in StrSplit(Sort(RTrim(s, "`n")), "`n") {
        p := dots[Integer(StrSplit(ln, "|")[2])]
        if !NightmareNearAny(spots, p, gap)
            spots.Push([p[1], p[2]])
        if spots.Length >= need
            break
    }
    return spots
}

NightmareWallTest(what) {
    Keys("q"), Wait(250)
    if what = "place"
        return NightmareDefenses("Wall", 3000)
    spots := NightmareWallScan(&dots)
    file := "nm_walls_" FormatTime(, "yyyyMMdd_HHmmss") ".bmp"
    try {
        DirCreate A_ScriptDir "\Logs"
        WinGetClientPos &ox, &oy, &cw, &ch, RBX
        FindText().SavePic(A_ScriptDir "\Logs\" file, ox, oy, ox + cw - 1, oy + ch - 1, 1)
    } catch
        file := ""
    list := ""
    for i, p in spots
        list .= (i > 1 ? ", " : "") i " " p[1] "," p[2]
    AddLog("Nightmare Wall test: " dots.Length " white-line dots, " spots.Length " Wall spots (nearest the core first): " (list = "" ? "none" : list)
        . (file != "" ? ". Picture: Logs\" file : ""))
    try NightmareMarkSpots(dots, spots, 10000)
    finally Keys("q")
    return [spots.Length > 0, dots.Length " line dots, " spots.Length " Wall spots marked for 10 s" (file != "" ? ", picture in Logs\" file : "")
            . (spots.Length ? "" : ". None seen: no Walls left, or the camera not on the floor?")]
}
NightmareMarkSpots(dots, spots, ms) {
    WinGetClientPos &ox, &oy, &cw, &ch, RBX
    g := Gui("+AlwaysOnTop -Caption +ToolWindow -DPIScale +E0x08000020")
    g.BackColor := "010101", g.MarginX := 0, g.MarginY := 0
    for p in dots
        g.Add("Text", "x" (p[1] - 1) " y" (p[2] - 1) " w3 h3 Background33FF33")
    g.SetFont("s8 bold", "Segoe UI")
    for i, p in spots
        g.Add("Text", "x" (p[1] - 9) " y" (p[2] - 7) " w18 h14 Center 0x200 BackgroundFFE000 c000000", i)
    g.Show("x" ox " y" oy " w" cw " h" ch " NoActivate")
    WinSetTransColor("010101", g)
    try Wait(ms)
    finally g.Destroy()
}

NightmarePathSpots(need, gap := 35, minD := 60) {
    hits := []
    dots := NightmarePathDots()
    if dots.Length < 20 && nightmarePathMem.Length
        dots := nightmarePathMem
    for p in dots {
        d := Sqrt((p[1] - 400) ** 2 + (p[2] - 290) ** 2)
        if d >= minD
            hits.Push([p[1], p[2], d])
    }
    if hits.Length < 20
        return []
    s := ""
    for i, h in hits
        s .= Format("{:06d}", Round(h[3] * 10)) "|" i "`n"
    s := Sort(RTrim(s, "`n"))
    spots := []
    for ln in StrSplit(s, "`n") {
        h := hits[Integer(StrSplit(ln, "|")[2])]
        ok := true
        for p in spots
            if (h[1] - p[1]) ** 2 + (h[2] - p[2]) ** 2 < gap ** 2 {
                ok := false
                break
            }
        if ok
            spots.Push([h[1], h[2]])
        if spots.Length >= need
            break
    }
    return spots
}

NightmareRedTiles() {
    cells := Map()
    try {
        WinGetClientPos &ox, &oy, , , RBX
        Fresh()
        scr := FindText()
        cy := 70
        while cy < 470 {
            cx := 175
            while cx < 630 {
                n := 0, h := 0, y := cy
                while y < cy + 10 {
                    x := cx
                    while x < cx + 10 {
                        c := scr.GetColor(ox + x, oy + y, 0)
                        r := (c >> 16) & 0xFF, g := (c >> 8) & 0xFF, b := c & 0xFF
                        n++, h += (r >= 125 && r <= 205 && g >= 50 && g <= 120 && b >= 70 && b <= 125 && r - b >= 35 && r - g >= 55)
                        x += 2
                    }
                    y += 2
                }
                if h * 2 >= n
                    cells[cx "," cy] := 1
                cx += 10
            }
            cy += 10
        }
    }
    return cells
}

NightmareInRed(cells, x, y) {
    if !cells.Count
        return false
    cx := 175 + (x - 175) // 10 * 10, cy := 70 + (y - 70) // 10 * 10
    loop 3 {
        ddy := (A_Index - 2) * 10
        loop 3
            if cells.Has((cx + (A_Index - 2) * 10) "," (cy + ddy))
                return true
    }
    sides := 0
    for d in [[-10, 0], [10, 0], [0, -10], [0, 10]] {
        loop 16 {
            if cells.Has((cx + d[1] * A_Index) "," (cy + d[2] * A_Index)) {
                sides++
                break
            }
        }
    }
    return sides = 4
}

NM_UI_BOXES() => [[0, 0, 215, 160], [12, 215, 172, 470], [300, 30, 505, 150], [580, 40, 800, 85], [640, 150, 790, 215],
    [315, 425, 490, 470], [645, 445, 800, 600], [200, 505, 610, 600]]
NmUIAt(x, y) {
    if x < 20 || x > 780 || y < 45 || y > 505
        return true
    for bx in NM_UI_BOXES()
        if x >= bx[1] && x <= bx[3] && y >= bx[2] && y <= bx[4]
            return true
    return false
}

NmShot() {
    WinGetClientPos &wx, &wy, , , RBX
    Stale(), Fresh()
    return {scr: FindText(), wx: wx, wy: wy}
}
NmRGB(s, x, y, &r, &g, &b) {
    c := s.scr.GetColor(s.wx + x, s.wy + y, 0)
    r := (c >> 16) & 0xFF, g := (c >> 8) & 0xFF, b := c & 0xFF
}
NmLumAt(s, x, y) {
    NmRGB(s, x, y, &r, &g, &b)
    return (r + g + b) / 3
}
NmIsRed(r, g, b) => r >= 100 && g <= 50 && b <= 75 && r - b >= 70
NmIsGreen(r, g, b) => g >= 180 && r <= 110 && b <= 110 && g - r >= 90
NmIsPink(r, g, b) => (r >= 210 && g >= 90 && g <= 175 && b >= 100 && b <= 190 && r - b >= 50)
    || (r >= 225 && g >= 140 && g <= 235 && b >= 140 && b <= 235 && r - g >= 20 && r - b >= 15 && Abs(b - g) <= 30)

NmCoreGlow(s, &cx, &cy) {
    W := 206, H := 139
    sat := []
    loop (W + 1) * (H + 1)
        sat.Push(0)
    j := 1
    while j <= H {
        row := 0, i := 1
        while i <= W {
            NmRGB(s, 117 + 3 * (i - 1), 87 + 3 * (j - 1), &r, &g, &b)
            row += r >= 225 && g >= 215 && b >= 150
            sat[j * (W + 1) + i + 1] := sat[(j - 1) * (W + 1) + i + 1] + row
            i++
        }
        j++
    }
    best := -1, cx := 384, cy := 327
    j := 11
    while j <= H - 10 {
        i := 11
        while i <= W - 10 {
            n := sat[(j + 10) * (W + 1) + i + 11] - sat[(j + 10) * (W + 1) + i - 10] - sat[(j - 11) * (W + 1) + i + 11] + sat[(j - 11) * (W + 1) + i - 10]
            if n > best
                best := n, cx := 117 + 3 * (i - 1), cy := 87 + 3 * (j - 1)
            i += 2
        }
        j += 2
    }
    return best
}

NmGridFit(s, gx, gy) {
    vp := [], hp := []
    loop 800
        vp.Push(0)
    loop 600
        hp.Push(0)
    y := 60
    while y <= 505 {
        x := 20
        while x <= 780 {
            if !NmUIAt(x, y) {
                NmRGB(s, x, y, &r, &g, &b)
                if NmIsRed(r, g, b) || (b >= r + 5 && r + g + b >= 135)
                    vp[x + 1]++
            }
            x++
        }
        y += 4
    }
    y := 45
    while y <= 505 {
        x := 20
        while x <= 780 {
            if !NmUIAt(x, y) {
                NmRGB(s, x, y, &r, &g, &b)
                if NmIsRed(r, g, b) || (b >= r + 5 && r + g + b >= 135)
                    hp[y + 1]++
            }
            x += 4
        }
        y++
    }
    fx := NmLatticeFit(vp, gx, 4, 20, 780), fy := NmLatticeFit(hp, gy, 3, 45, 505)
    return {ox: fx[1], px: fx[2], oy: fy[1], py: fy[2]}
}
NmLatticeFit(p, g0, k, lo, hi) {
    best := -1, bo := g0, bp := 91
    o := g0 - 14
    while o <= g0 + 14 {
        per := 88.0
        while per <= 94 {
            sc := 0, n := -k
            while n <= k {
                q := Round(o + n * per)
                if q >= lo + 2 && q <= hi - 2 {
                    m := 0, d := -2
                    while d <= 2 {
                        m := Max(m, p[q + d + 1]), d++
                    }
                    sc += m
                }
                n++
            }
            if sc > best
                best := sc, bo := o, bp := per
            per += 0.5
        }
        o++
    }
    return [bo, bp]
}

NmEdgeCls(s, x1, y1, x2, y2, vert) {
    if NmUIAt((x1 + x2) / 2, (y1 + y2) / 2)
        return "U"
    cR := 0, cG := 0, cP := 0, cW := 0, tot := 0
    loop 15 {
        t := 0.15 + 0.05 * (A_Index - 1)
        x := Round(x1 + (x2 - x1) * t), y := Round(y1 + (y2 - y1) * t)
        if NmUIAt(x, y)
            continue
        tot++
        fR := 0, fG := 0, fP := 0, fW := 0, d := -7
        while d <= 7 {
            xx := vert ? x + d : x, yy := vert ? y : y + d
            NmRGB(s, xx, yy, &r, &g, &b)
            if NmIsRed(r, g, b)
                fR := 1
            else if NmIsGreen(r, g, b)
                fG := 1
            else if NmIsPink(r, g, b)
                fP := 1
            else if b >= r + 5 && r + g + b >= 135 {
                L := (r + g + b) / 3
                if L - NmLumAt(s, vert ? xx - 5 : xx, vert ? yy : yy - 5) >= 7 && L - NmLumAt(s, vert ? xx + 5 : xx, vert ? yy : yy + 5) >= 7
                    fW := 1
            }
            d++
        }
        cR += fR, cG += fG, cP += fP, cW += fW
    }
    if tot < 5
        return "U"
    if cG >= 0.4 * tot
        return "G"
    if cR >= 0.4 * tot
        return "R"
    if cP >= 0.25 * tot
        return "P"
    if cW >= 0.3 * tot
        return "W"
    return "N"
}

NmFunnelEdges() {
    static out := ""
    if IsObject(out)
        return out
    out := []
    j := -3
    while j <= 2 {
        i := -4
        while i <= 4 {
            out.Push({key: "v" i "," j, vert: true, i: i, j: j, a: (i - 1) "," j, b: i "," j})
            i++
        }
        j++
    }
    j := -2
    while j <= 2 {
        i := -5
        while i <= 4 {
            out.Push({key: "h" i "," j, vert: false, i: i, j: j, a: i "," (j - 1), b: i "," j})
            i++
        }
        j++
    }
    return out
}
NmEdgeXY(G, e, &x1, &y1, &x2, &y2) {
    if e.vert
        x1 := x2 := G.ox + e.i * G.px, y1 := G.oy + e.j * G.py, y2 := y1 + G.py
    else
        y1 := y2 := G.oy + e.j * G.py, x1 := G.ox + e.i * G.px, x2 := x1 + G.px
}
NmEdgeMid(G, e, &x, &y) {
    NmEdgeXY(G, e, &x1, &y1, &x2, &y2)
    x := Round((x1 + x2) / 2), y := Round((y1 + y2) / 2)
}

NmFunnelView(where, save := "") {
    it := NIGHTMARE_DEFENSES()[1]
    Keys("q"), Wait(200)
    RbxMove(720, 560)
    NightmareDefPick(it)
    Wait(450)
    try {
        s := NmShot()
        glow := NmCoreGlow(s, &gx, &gy)
        if glow < 60 {
            AddLog("Nightmare: Funnel Walls (" where "): the core wasn't seen (glow " glow ")")
            return ""
        }
        G := NmGridFit(s, gx, gy)
        cls := Map(), n := Map()
        for e in NmFunnelEdges() {
            NmEdgeXY(G, e, &x1, &y1, &x2, &y2)
            c := NmEdgeCls(s, x1, y1, x2, y2, e.vert)
            cls[e.key] := c, n[c] := (n.Has(c) ? n[c] : 0) + 1
        }
        if save != ""
            try {
                DirCreate A_ScriptDir "\Logs"
                WinGetClientPos &ox, &oy, &cw, &ch, RBX
                FindText().SavePic(A_ScriptDir "\Logs\" save, ox, oy, ox + cw - 1, oy + ch - 1, 1)
            }
        t := ""
        for c in ["W", "P", "R", "G", "N", "U"]
            t .= c " " (n.Has(c) ? n[c] : 0) " "
        AddLog("Nightmare: Funnel Walls (" where "): core at " gx "," gy " (glow " glow "), grid crossing " G.ox "," G.oy
            . " squares " G.px " x " G.py ", edges: " RTrim(t))
        return {G: G, cls: cls, glow: glow}
    } finally
        Keys("q"), Wait(200)
}

NmFunnelPlan(cls1, more := "") {
    INF := 100000
    cls := Map()
    for e in NmFunnelEdges() {
        c := cls1.Has(e.key) ? cls1[e.key] : "U"
        if IsObject(more)
            for c2 in more
                if (c = "U" || c = "N") && c2.Has(e.key) && c2[e.key] != "U" && c2[e.key] != "N"
                    c := c2[e.key]
        cls[e.key] := c
    }
    inBlock(k) {
        f := StrSplit(k, ",")
        return f[1] >= -2 && f[1] <= 1 && f[2] >= -1 && f[2] <= 0
    }
    cost(e) {
        if inBlock(e.a) || inBlock(e.b)
            return INF
        c := cls[e.key]
        return c = "W" || c = "P" ? 1 : c = "G" || c = "R" ? 0 : 50
    }
    res := Map(), nb := Map()
    link(u, v, c) {
        if !nb.Has(u)
            nb[u] := []
        if !nb.Has(v)
            nb[v] := []
        if !res.Has(u "|" v)
            nb[u].Push(v), nb[v].Push(u), res[u "|" v] := 0, res[v "|" u] := 0
        res[u "|" v] += c, res[v "|" u] += c
    }
    for e in NmFunnelEdges()
        link(e.a, e.b, cost(e))
    i := -5
    while i <= 4 {
        j := -3
        while j <= 2 {
            if inBlock(i "," j)
                link("S", i "," j, INF)
            if i = -5 || i = 4 || j = -3 || j = 2
                link(i "," j, "T", INF)
            j++
        }
        i++
    }
    loop 3000 {
        prev := Map("S", ""), q := ["S"], qi := 1
        while qi <= q.Length && !prev.Has("T") {
            u := q[qi++]
            for v in nb[u]
                if !prev.Has(v) && res[u "|" v] > 0
                    prev[v] := u, q.Push(v)
        }
        if !prev.Has("T")
            break
        f := INF, v := "T"
        while v != "S"
            u := prev[v], f := Min(f, res[u "|" v]), v := u
        v := "T"
        while v != "S"
            u := prev[v], res[u "|" v] -= f, res[v "|" u] += f, v := u
    }
    walls := [], leaks := []
    for e in NmFunnelEdges()
        if prev.Has(e.a) != prev.Has(e.b) && (c := cost(e)) > 0 && c < INF {
            if c = 1
                walls.Push(e)
            else
                leaks.Push(e)
        }
    ex(e) => e.vert ? e.i : e.i + 0.5
    ey(e) => e.vert ? e.j + 0.5 : e.j
    ent := "", bk := 0, bl := 0, all := []
    for e in walls
        all.Push(e)
    for e in leaks
        all.Push(e)
    for k, e in all
        if !IsObject(ent) || ex(e) > ex(ent) || (ex(e) = ex(ent) && Abs(ey(e)) < Abs(ey(ent)))
            ent := e, bk := k
    if IsObject(ent) && bk <= walls.Length
        walls.RemoveAt(bk)
    else if IsObject(ent)
        leaks.RemoveAt(bk - walls.Length)
    out := []
    for e in walls {
        k := out.Length + 1
        while k > 1 && ey(out[k - 1]) - ex(out[k - 1]) < ey(e) - ex(e)
            k--
        out.InsertAt(k, e)
    }
    return {walls: out, leaks: leaks, open: IsObject(ent) ? ent : "", cls: cls}
}

NmFunnelPlace(G, plan, done, st, where, spawnG := "") {
    it := NIGHTMARE_DEFENSES()[1]
    for e in plan.walls {
        if done.Has(e.key)
            continue
        NmEdgeMid(G, e, &x, &y)
        if NmUIAt(x, y)
            continue
        if IsObject(spawnG) {
            NmEdgeMid(spawnG, e, &x2, &y2)
            if !NmUIAt(x2, y2)
                continue
        }
        if !NightmareDefLeft(it[4])
            return "no Walls left"
        done[e.key] := 1
        n0 := NightmareWallCount()
        NightmareDefPick(it)
        Wait(300)
        Step("Nightmare: Funnel Wall on " e.key " at " x "," y " (" where ")")
        Clk(x, y)
        Wait(450)
        Stale()
        n1 := NightmareWallCount()
        Keys("q"), Wait(250)
        ok := n0 != "" && n1 != "" ? (n1 < n0 ? "went down" : "not placed (a Wall there already, or refused)") : "placed? (Wall count not read)"
        if n0 != "" && n1 != "" && n1 < n0
            st.put++
        AddLog("Nightmare: Funnel Wall " e.key " at " x "," y " (" where "): " ok (n0 != "" && n1 != "" ? " (Walls " n0 " -> " n1 ")" : ""))
        st.log .= (st.log = "" ? "" : ", ") e.key (n0 != "" && n1 != "" ? (n1 < n0 ? " ok" : " x") : " ?")
    }
    return ""
}
NmFunnelPlanText(p) {
    t := ""
    for e in p.walls
        t .= (t = "" ? "" : " ") e.key
    return p.walls.Length " Wall" (p.walls.Length = 1 ? "" : "s") (t != "" ? " (" t ")" : "")
        . (p.open != "" ? ", open (right): " p.open.key : "") (p.leaks.Length ? ", " p.leaks.Length " other gap" (p.leaks.Length = 1 ? "" : "s") " it can't close (under a panel in every view / not read)" : "")
}

NmFunnelWalkMs() => Max(0, Min(5000, Integer(cfg.Get("nmFunnelWalk", 1000))))
NM_FUNNEL_WALKS() => [["a", "left"], ["s", "back"], ["w", "forward"]]
NmFunnelWalk(ms, key, what) {
    Keys("q"), Wait(200)
    Step("Nightmare: Funnel Walls, walking " what " " Round(ms / 1000, 1) " s")
    FocusRoblox()
    SendKeys("{" key " down}")
    try Wait(ms)
    finally SendKeys("{" key " up}")
    Wait(500)
}

NmFunnelReadAll(stamp := "") {
    A := NmFunnelView("spawn", stamp != "" ? "nm_funnel_spawn_" stamp ".bmp" : "")
    if !IsObject(A)
        return ""
    views := []
    if (ms := NmFunnelWalkMs())
        for w in NM_FUNNEL_WALKS() {
            try {
                NmFunnelWalk(ms, w[1], w[2])
                v := NmFunnelView("walked " w[2], stamp != "" ? "nm_funnel_" w[2] "_" stamp ".bmp" : "")
                if IsObject(v)
                    v.walk := w, views.Push(v)
            } finally {
                Keys("q"), Wait(250)
                TeleportToSpawn()
                Wait(600)
            }
        }
    return {A: A, views: views}
}
NmFunnelClsList(R) {
    out := []
    for v in R.views
        out.Push(v.cls)
    return out
}
NmFunnelToDo(G, plan, done) {
    n := 0
    for e in plan.walls
        if !done.Has(e.key) {
            NmEdgeMid(G, e, &x, &y)
            n += !NmUIAt(x, y)
        }
    return n
}

NightmareWallFunnel() {
    st := {put: 0, log: ""}, done := Map(), why := ""
    R := NmFunnelReadAll()
    if !IsObject(R)
        return [0, "the core wasn't seen"]
    plan := NmFunnelPlan(R.A.cls, NmFunnelClsList(R))
    AddLog("Nightmare: Funnel Walls plan: " NmFunnelPlanText(plan))
    ms := NmFunnelWalkMs()
    for v in R.views {
        if why != ""
            break
        if !NmFunnelToDo(v.G, plan, done)
            continue
        cnt := 0
        for e in plan.walls
            if !done.Has(e.key) {
                NmEdgeMid(v.G, e, &x, &y), NmEdgeMid(R.A.G, e, &x2, &y2)
                cnt += !NmUIAt(x, y) && NmUIAt(x2, y2)
            }
        if !cnt
            continue
        try {
            NmFunnelWalk(ms, v.walk[1], v.walk[2])
            G := NmFunnelView("walked " v.walk[2] " again")
            why := NmFunnelPlace(IsObject(G) ? G.G : v.G, plan, done, st, "walked " v.walk[2], R.A.G)
        } finally {
            Keys("q"), Wait(250)
            TeleportToSpawn()
            Wait(600)
        }
    }
    if why = "" {
        C := NmFunnelView("back on spawn")
        why := NmFunnelPlace(IsObject(C) ? C.G : R.A.G, plan, done, st, "spawn")
    }
    left := 0
    for e in plan.walls
        left += !done.Has(e.key)
    if why = ""
        why := left ? left " planned Wall" (left = 1 ? "" : "s") " not clickable in any view" : "the plan's done"
    AddLog("Nightmare: Funnel Walls done: " st.put " went down (" why ")" (st.log != "" ? ": " st.log : ""))
    return [st.put, st.put " went down, " why]
}

NightmareFunnelTest() {
    stamp := FormatTime(, "yyyyMMdd_HHmmss")
    R := NmFunnelReadAll(stamp)
    if !IsObject(R)
        return [false, "The core wasn't seen (camera not lined up?)"]
    plan := NmFunnelPlan(R.A.cls, NmFunnelClsList(R))
    C := NmFunnelView("back on spawn")
    G := IsObject(C) ? C.G : R.A.G
    txt := NmFunnelPlanText(plan)
    AddLog("Nightmare Funnel test: " txt ". Pictures: Logs\nm_funnel_*_" stamp ".bmp")
    try NmFunnelMark(G, plan, 15000)
    return [plan.walls.Length > 0, txt]
}
NmFunnelMark(G, plan, ms) {
    WinGetClientPos &ox, &oy, &cw, &ch, RBX
    g := Gui("+AlwaysOnTop -Caption +ToolWindow -DPIScale +E0x08000020")
    g.BackColor := "010101", g.MarginX := 0, g.MarginY := 0
    col := Map("W", "FFFFFF", "R", "FF2020", "G", "20FF20", "P", "FF70D0", "N", "707070", "U", "202080")
    for e in NmFunnelEdges() {
        NmEdgeMid(G, e, &x, &y)
        if x >= 0 && x <= cw && y >= 0 && y <= ch
            g.Add("Text", "x" (x - 3) " y" (y - 3) " w7 h7 Background" col[plan.cls[e.key]])
    }
    g.SetFont("s8 bold", "Segoe UI")
    for e in plan.leaks {
        NmEdgeMid(G, e, &x, &y)
        g.Add("Text", "x" (x - 8) " y" (y - 7) " w16 h14 Center 0x200 BackgroundFF8C00 c000000", "?")
    }
    if plan.open != "" {
        NmEdgeMid(G, plan.open, &x, &y)
        g.Add("Text", "x" (x - 8) " y" (y - 7) " w16 h14 Center 0x200 Background20A0FF c000000", "O")
    }
    for k, e in plan.walls {
        NmEdgeMid(G, e, &x, &y)
        g.Add("Text", "x" (x - 9) " y" (y - 7) " w18 h14 Center 0x200 BackgroundFFE000 c000000", k)
    }
    g.Show("x" ox " y" oy " w" cw " h" ch " NoActivate")
    WinSetTransColor("010101", g)
    try Wait(ms)
    finally g.Destroy()
}

NightmareWallCount() {
    try {
        WinGetClientPos &ox, &oy, , , RBX
        for tf in [{scale: 3, grayscale: true}, {scale: 3, grayscale: true, invertcolors: true}] {
            t := OCR.FromRect(ox + 34, oy + 344, 32, 24, OcrLang(), tf).Text
            if RegExMatch(t, "(\d+)", &m)
                return Integer(m[1])
        }
    }
    return ""
}

NightmareUnitPathPoints() {
    out := []
    path := NightmarePathSpots(30, 30, 50)
    if !path.Length {
        AddLog("Nightmare: no enemy path seen for the units, placing with your spots / pattern")
        return out
    }
    for p in path
        for d in [[-22, 0], [22, 0], [0, -22], [0, 22], [0, 0]] {
            x := p[1] + d[1], y := p[2] + d[2]
            if x < 40 || x > 760 || y < 90 || y > 500 || NoPlace(x, y)
                continue
            near := false
            for q in out
                if (q.x - x) ** 2 + (q.y - y) ** 2 < 18 ** 2 {
                    near := true
                    break
                }
            if !near
                out.Push({x: x, y: y})
        }
    AddLog("Nightmare: units placed near the enemy path first (" out.Length " spots along " path.Length " path points)")
    return out
}

NightmareExtraUp() => ColorShare(585, 216, 705, 229, (r, g, b) => r > 220 && g > 170 && b < 90) >= 0.2
    && ColorShare(545, 366, 625, 380, (r, g, b) => g > 170 && r < 150 && b < 120) >= 0.1
    && ColorShare(665, 366, 745, 380, (r, g, b) => r > 150 && g < 90 && b < 90) >= 0.1

global nightmareExtraAt := -99999
NightmareExtraPanel() => NightmareExtraUp() || A_TickCount - nightmareExtraAt < 30000

NightmareExtra() {
    global nightmareExtraAt
    nightmareExtraAt := A_TickCount
    use := cfg.Get("nmExtra", 0)
    AddLog("Nightmare: Extra Rewards, " (use ? "Use Boosts" : "Don't Use") " (ModeConfig > Nightmare > ExtraRewards)")
    Step("Nightmare: Extra Rewards: " (use ? "Use Boosts" : "Don't Use"))
    loop 3 {
        Clk(use ? 585 : 703, 373)
        Wait(700)
        Stale()
        if !NightmareExtraUp()
            return true
    }
    AddLog("Nightmare: the Extra Rewards window didn't close")
    SaveDebugShot("nightmare_extra")
    return false
}
