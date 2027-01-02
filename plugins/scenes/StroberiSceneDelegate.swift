import UIKit

@objc(StroberiSceneDelegate)
final class StroberiSceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
          let appDelegate = UIApplication.shared.delegate as? AppDelegate,
          let window = appDelegate.window else { return }

    // Expo SDK 54's dev launcher needs the React Native window during app launch.
    // Attach that same window instead of creating a second React Native root.
    window.windowScene = windowScene
    self.window = window
    window.makeKeyAndVisible()

    self.scene(scene, openURLContexts: connectionOptions.urlContexts)
    for activity in connectionOptions.userActivities {
      self.scene(scene, continue: activity)
    }
  }

  func scene(_ scene: UIScene, openURLContexts urlContexts: Set<UIOpenURLContext>) {
    let application = UIApplication.shared
    for context in urlContexts {
      var options: [UIApplication.OpenURLOptionsKey: Any] = [
        .openInPlace: context.options.openInPlace,
      ]
      options[.sourceApplication] = context.options.sourceApplication
      options[.annotation] = context.options.annotation
      _ = application.delegate?.application?(application, open: context.url, options: options)
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    let application = UIApplication.shared
    _ = application.delegate?.application?(
      application,
      continue: userActivity,
      restorationHandler: { _ in }
    )
  }
}
