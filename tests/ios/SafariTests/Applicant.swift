import XCTest

/// Drives the H5 in the real Mobile Safari of an iOS Simulator: real taps, the real on-screen keyboard, the real menus.
/// Start it with `npm run test:ios`, which serves the page and can cut the network on request.
class Applicant: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    var page: XCUIElement { safari.webViews.firstMatch }
    var origin: String { setting("H5_ORIGIN") }

    func setting(_ name: String) -> String {
        ProcessInfo.processInfo.environment[name] ?? ""
    }

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
    }

    // MARK: looking

    func text(_ part: String) -> XCUIElement {
        page.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
    }

    func button(_ start: String) -> XCUIElement {
        page.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch
    }

    func see(_ part: String, _ seconds: TimeInterval = 10, line: UInt = #line) {
        XCTAssertTrue(text(part).waitForExistence(timeout: seconds), "没有出现：\(part)", line: line)
    }

    func progress(_ done: Int, _ seconds: TimeInterval = 10, line: UInt = #line) {
        XCTAssertTrue(button("已填 \(done)/7").waitForExistence(timeout: seconds), "进度不是 \(done)/7", line: line)
    }

    func photo(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    /// The AI notice must be complete, on screen and not covered.
    func checkNotice(line: UInt = #line) {
        let notice = page.links["本服务由 AI 提供 · 可随时转人工"]
        XCTAssertTrue(notice.waitForExistence(timeout: 5), "看不到 AI 标识", line: line)
        XCTAssertTrue(notice.isHittable, "AI 标识被挡住", line: line)
        XCTAssertTrue(safari.frame.contains(notice.frame), "AI 标识超出屏幕 \(notice.frame)", line: line)
    }

    /// Every button of the page must lie inside the screen from left to right.
    func checkWidth(line: UInt = #line) {
        for item in page.buttons.allElementsBoundByIndex + page.links.allElementsBoundByIndex {
            let frame = item.frame
            XCTAssertTrue(frame.minX >= -1 && frame.maxX <= safari.frame.maxX + 1, "\(item.label) 左右超出屏幕 \(frame)", line: line)
        }
    }

    /// Runs the layout check of the browser tests (tests/e2e/layout-check.ts) inside this Safari. See scripts/ios.mjs.
    func checkLayout(line: UInt = #line) {
        XCTAssertEqual(ask("check"), "", "版面有问题", line: line)
    }

    /// Talks to scripts/ios.mjs.
    @discardableResult func ask(_ what: String) -> String {
        (try? String(contentsOf: URL(string: "\(setting("CONTROL"))/\(what)")!, encoding: .utf8)) ?? "没有回应"
    }

    // MARK: doing

    /// How far down `target` can be tapped. Safari also calls a button hittable that is behind the input row, behind
    /// the "more below" strip or behind Safari's own bar.
    private func edge(for target: XCUIElement) -> CGFloat {
        let chinese = page.textFields["输入回答或问题"]
        let input = chinese.exists ? chinese : page.textFields["Type an answer or question"]
        if input.exists {
            let beside = ["说话", "发送", "问政策", "收起", "我的信息", "转人工", "Speak", "Send", "Policies", "Close", "My info", "Staff", "Talk to staff"].contains(target.label)
            return beside ? safari.frame.maxY : input.frame.minY - 70
        }
        let menu = safari.buttons["MoreMenuButton"].firstMatch
        return menu.exists && menu.frame.minY > safari.frame.midY ? menu.frame.minY - 90 : safari.frame.maxY
    }

    /// With enlarged text some buttons start below the visible part. Swipe to them, as a person would.
    func tap(_ target: XCUIElement) {
        for _ in 0..<8 {
            let edge = edge(for: target)
            let place = target.frame
            if target.isHittable && place.maxY <= edge { break }
            let from = safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: safari.frame.midX, dy: min(edge, safari.frame.midY) - 10))
            from.press(forDuration: 0.05, thenDragTo: from.withOffset(CGVector(dx: 0, dy: -160)), withVelocity: .slow, thenHoldForDuration: 0.1)
            var last = target.frame
            repeat { last = target.frame; usleep(200_000) } while target.frame != last // a tap on a gliding page only stops it
            if last == place { break } // that was the end
        }
        target.tap()
    }

    func press(_ start: String, line: UInt = #line) {
        let target = button(start)
        XCTAssertTrue(target.waitForExistence(timeout: 10), "没有按钮：\(start)", line: line)
        tap(target)
    }

    /// Opens the page the way a poster code does.
    func open(path: String = "/?source_channel=ios_simulator") {
        safari.launch()
        XCUIDevice.shared.system.open(URL(string: origin + path)!)
    }

    /// Ends on the consent page. Leftovers of an earlier test on the same simulator are deleted first.
    func openConsent() {
        open()
        let box = page.switches.firstMatch
        for _ in 0..<25 where !box.exists && !button("已填").exists && !button("重新报名").exists { sleep(1) } // a cold Safari is slow
        if box.exists { return }
        if button("已填").exists {
            press("已填")
            press("撤回同意并删除")
            press("确定删除")
        }
        press("重新报名")
        XCTAssertTrue(box.waitForExistence(timeout: 10))
    }

    func agree(line: UInt = #line) {
        let label = text("我看完了，同意以上内容").frame
        XCTAssertLessThanOrEqual(label.maxY, button("开始报名").frame.minY + 1, "同意的文字压到了按钮", line: line)
        tap(page.switches.firstMatch)
        press("开始报名")
        see("怎么称呼你")
    }

    /// Types on the on-screen keyboard and taps 发送 once. That tap also closes the keyboard.
    func say(_ words: String) {
        let input = page.textFields["输入回答或问题"]
        XCTAssertTrue(input.waitForExistence(timeout: 10))
        input.tap()
        input.typeText(words)
        press("发送")
    }

    func choose(_ option: String, from menu: String) {
        press(menu)
        let list = safari.collectionViews.firstMatch
        XCTAssertTrue(list.waitForExistence(timeout: 5))
        let row = safari.collectionViews.buttons[option]
        for _ in 0..<8 where !(row.exists && row.isHittable) { list.swipeUp(velocity: .slow) }
        row.tap()
    }

    func fillRest() {
        for answer in ["东湖街道", "全职", "有", "马上可以", "1 到 3 年"] { press(answer) }
        progress(7)
    }

    /// Picks the first free time of the nearest station.
    func pickTime() {
        tap(page.buttons.matching(NSPredicate(format: "label MATCHES %@", ".* [0-9]+:[0-9]+")).firstMatch)
    }
}
