import XCTest

final class EnglishTests: Applicant {
    /// Verify the language switch, English replies and a real Safari booking using only synthetic data.
    func testEnglishApplication() {
        openConsent()
        let switcher = page.links["English"]
        XCTAssertTrue(switcher.waitForExistence(timeout: 10))
        switcher.tap()
        see("Apply in 7 steps")
        let notice = page.links["AI assistant · Talk to a person"]
        XCTAssertTrue(notice.waitForExistence(timeout: 10))
        XCTAssertTrue(notice.isHittable)
        photo("80-English-consent")
        tap(page.switches.firstMatch)
        press("Start application")
        see("What should I call you?")
        let input = page.textFields["Type an answer or question"]
        XCTAssertTrue(input.waitForExistence(timeout: 10))
        input.tap()
        input.typeText("Alex, 1991-05, full-time")
        press("Send")
        XCTAssertTrue(button("3/7 complete").waitForExistence(timeout: 10))
        for answer in ["East Lake", "Yes", "Now", "1 to 3 years"] { press(answer) }
        XCTAssertTrue(button("7/7 complete").waitForExistence(timeout: 10))
        photo("81-English-application")
        press("Is there a deposit?")
        see("Equipment and deposits")
        photo("82-English-policy")
        press("Choose a station")
        see("Estimated distances")
        photo("83-English-stations")
        pickTime()
        press("Book ")
        see("Interview booked")
        checkWidth()
        XCTAssertTrue(notice.isHittable)
        XCTAssertTrue(page.links["Get directions"].exists)
        photo("84-English-confirmation")
        press("Back")
        press("My info")
        see("Retained until")
        photo("85-English-data")
        press("Withdraw and delete")
        press("Delete permanently")
        see("Your data was deleted")
        photo("86-English-deletion")
    }
}

final class JourneyTests: Applicant {
    /// 渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页
    /// Open the poster link, give consent, complete seven fields, ask about policy and book a station interview.
    func testRegisterAskBook() {
        openConsent()
        checkNotice()
        photo("01-告知同意")
        press("开始报名")
        see("先勾选上面的")
        agree()

        let input = page.textFields["输入回答或问题"]
        input.tap()
        let keyboard = safari.keyboards.firstMatch
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5))
        checkNotice()
        XCTAssertLessThanOrEqual(input.frame.maxY, keyboard.frame.minY, "输入框被键盘挡住")
        XCTAssertTrue(text("怎么称呼你").isHittable, "看不到正在问的问题")
        photo("02-弹出键盘")
        input.typeText("王小明")
        press("发送")
        progress(1)
        choose("1991 年", from: "出生年份")
        choose("5 月", from: "出生月份")
        photo("03-出生年月")
        press("确定")
        fillRest()
        photo("04-七项完成")

        press("问政策")
        press("要交押金吗")
        see("出处：")
        photo("05-政策问答")

        press("选站点约面试")
        see("距离按你填的")
        photo("06-推荐站点")
        pickTime()
        checkNotice()
        photo("07-确认时间")
        press("约 ")
        see("面试约好了")
        checkNotice()
        XCTAssertTrue(page.links["导航去站点"].isHittable)
        XCTAssertTrue(page.links.containing(NSPredicate(format: "label CONTAINS %@", "打给站长")).firstMatch.exists)
        photo("08-预约结果")

        XCUIDevice.shared.orientation = .landscapeLeft
        checkNotice()
        see("面试约好了")
        photo("09-横屏")
        XCUIDevice.shared.orientation = .portrait
        checkNotice()
    }
}

final class OfflineTests: Applicant {
    override var origin: String { setting("CUTTABLE_ORIGIN") }

    /// 断网 10 秒，期间还把 Safari 关掉重开；恢复后会话和进度都在，没发出的话自动补发
    /// Close and reopen Safari while offline for ten seconds. Verify session recovery, progress and delivery of the pending message.
    func testTenSecondsWithoutNetwork() {
        ask("up")
        openConsent()
        agree()
        say("我叫王小明，1991年5月")
        progress(2)
        sleep(2) // Safari writes storage to disk a moment later

        ask("down")
        let cut = Date()
        press("东湖街道")
        see("还没发出")
        checkNotice()
        photo("20-断网")
        safari.terminate()
        open()
        see("还没发出")
        progress(2)
        see("我叫王小明")
        photo("21-断网时重新打开")
        let left = 10 - Date().timeIntervalSince(cut)
        if left > 0 { Thread.sleep(forTimeInterval: left) }
        print("断网时长 \(Int(Date().timeIntervalSince(cut))) 秒")

        ask("up")
        progress(3, 20)
        XCTAssertTrue(text("还没发出").waitForNonExistence(timeout: 5))
        press("全职")
        progress(4)
        photo("22-恢复后接着填")
    }
}

final class RightsTests: Applicant {
    /// 查看 → 更正 → 下载副本 → 撤回删除 → 重新打开是全新的
    /// View and edit the application, download a copy, withdraw consent and verify that reopening starts a new application.
    func testViewCorrectDownloadDelete() {
        openConsent()
        agree()
        say("我叫王小明，1991年5月")
        progress(2)
        fillRest()
        press("我的信息")
        press("更正称呼")
        let name = page.textFields.firstMatch
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        name.tap()
        name.typeText("李小红")
        photo("30-更正称呼")
        press("保存")
        see("李**")
        checkNotice()
        photo("31-我的信息")

        press("下载信息副本")
        see("李小红")
        press("下载文件")
        let ask = safari.otherElements["SFDialogView"].firstMatch
        XCTAssertTrue(ask.waitForExistence(timeout: 10), "Safari 没有询问是否下载")
        let question = ask.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "我的报名信息.txt")).firstMatch
        XCTAssertTrue(question.exists, "下载的文件名不对")
        photo("32-下载副本")
        ask.buttons["Download"].tap()
        XCTAssertTrue(ask.waitForNonExistence(timeout: 5))
        sleep(1)
        photo("33-下载完成")

        press("返回")
        press("撤回同意并删除")
        checkNotice()
        photo("34-确认删除")
        press("确定删除")
        see("都已删除")
        photo("35-已删除")
        open()
        XCTAssertTrue(page.switches.firstMatch.waitForExistence(timeout: 10), "删除后重新打开应回到告知页")
        XCTAssertFalse(text("李小红").exists)
    }
}

/// Walks through every main screen and lets a program look for overflow, overlaps and cut-off text on each.
class LayoutTests: Applicant {
    override var origin: String { setting("INSPECTED_ORIGIN") }

    private func check(_ name: String, line: UInt = #line) {
        checkNotice(line: line)
        photo(name)
        checkLayout(line: line)
    }

    func walk(_ first: Int, _ size: String) {
        let input = page.textFields["输入回答或问题"]
        check("\(first)-\(size)-告知同意")
        agree()
        input.tap()
        XCTAssertTrue(safari.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertLessThanOrEqual(input.frame.maxY, safari.keyboards.firstMatch.frame.minY, "输入框被键盘挡住")
        checkNotice()
        photo("\(first + 1)-\(size)-弹出键盘")
        input.typeText("我叫王小明，1991年5月")
        press("发送")
        progress(2)
        check("\(first + 2)-\(size)-对话")
        fillRest()
        press("问政策")
        press("要交押金吗")
        see("出处：")
        check("\(first + 3)-\(size)-政策问答")
        press("选站点约面试")
        see("距离按你填的")
        check("\(first + 4)-\(size)-推荐站点")
        pickTime()
        check("\(first + 5)-\(size)-确认时间")
        press("约 ")
        see("面试约好了")
        check("\(first + 6)-\(size)-预约结果")
        press("返回")
        press("我的信息")
        see("王**")
        check("\(first + 7)-\(size)-我的信息")
    }
}

final class NormalTextTests: LayoutTests {
    /// 100% 字号走完整个流程，最后转横屏
    /// Complete the flow at 100% text size, then rotate to landscape.
    func testNormalText() {
        openConsent()
        walk(40, "字号100")
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertTrue(button("返回").waitForExistence(timeout: 5))
        checkNotice()
        checkLayout()
    }
}

final class PageZoomTests: LayoutTests {
    override func tearDown() {
        zoom(to: "100%") // Safari remembers it for the next visit
    }

    /// Safari's own control: page menu → Page Zoom.
    private func zoom(to target: String) {
        safari.buttons["MoreMenuButton"].firstMatch.tap()
        safari.buttons["Page Zoom"].firstMatch.tap()
        let size = safari.otherElements["Text size"].firstMatch
        XCTAssertTrue(size.waitForExistence(timeout: 5))
        let percent = { Int((size.value as? String ?? "").dropLast()) ?? 0 }
        let wanted = Int(target.dropLast())!
        for _ in 0..<12 where percent() != wanted {
            safari.buttons[percent() < wanted ? "Increment" : "Decrement"].firstMatch.tap()
            usleep(300_000)
        }
        XCTAssertEqual(size.value as? String, target)
        page.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap() // closes the control
        XCTAssertTrue(size.waitForNonExistence(timeout: 5))
    }

    /// 页面打开着的时候，用 Safari 自己的“页面缩放”调到 150%，走完整个流程
    /// Set Safari page zoom to 150% while the page is open, then complete the flow.
    func testPageZoom150() {
        openConsent()
        let normal = page.links.firstMatch.frame.height
        zoom(to: "150%")
        XCTAssertGreaterThanOrEqual(page.links.firstMatch.frame.height, normal * 1.45, "页面没有放大")
        walk(50, "页面缩放150")
    }
}

final class WeChatTextTests: LayoutTests {
    override var origin: String { setting("WECHAT_TEXT_ORIGIN") }

    /// 像 iPhone 微信那样只把文字放大到 150%，走完整个流程
    /// Complete the flow with text alone scaled to 150% to simulate WeChat on iPhone.
    func testWeChatText150() {
        openConsent()
        walk(60, "微信字号150")
    }
}

final class SystemTextTests: LayoutTests {
    override func tearDown() {
        ask("text-size/large") // the default
    }

    /// 页面打开着，去 iPhone「设置」把文字调大再回来：页面跟着放大到 150%，走完整个流程
    /// Change the text size in Settings, return to the open page, verify 150% scaling and complete the flow.
    func testSystemText150() {
        openConsent()
        let normal = page.links.firstMatch.frame.height
        XCUIDevice.shared.press(.home)
        ask("text-size/accessibility-medium") // 28 points instead of 17, which is 165%; the page stops at 150%
        safari.activate()
        for _ in 0..<10 where page.links.firstMatch.frame.height < normal * 1.45 { usleep(500_000) }
        XCTAssertGreaterThanOrEqual(page.links.firstMatch.frame.height, normal * 1.45, "页面没有跟着放大")
        walk(70, "系统文字150")
    }
}

final class MicrophoneTests: Applicant {
    /// 不给麦克风权限：说明原因，回到打字
    /// Deny microphone access, check the explanation and return to typing.
    func testRefused() {
        openConsent()
        agree()
        press("说话")
        let ask = safari.alerts.firstMatch
        XCTAssertTrue(ask.waitForExistence(timeout: 10), "Safari 没有询问麦克风权限")
        photo("80-询问麦克风")
        ask.buttons["Cancel"].tap()
        see("没有麦克风权限，请打字")
        checkNotice()
        photo("81-没给权限")
        say("王小明")
        progress(1)
    }
}
