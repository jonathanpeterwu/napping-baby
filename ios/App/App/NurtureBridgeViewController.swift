import UIKit
import Capacitor

/// Custom bridge controller (referenced from Main.storyboard) so we can register
/// app-local plugins. See Capacitor docs: "Custom Native iOS Code".
class NurtureBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
