import { registerRootComponent } from "expo";
// Defines the visit task before anything else, so it can run without the screen.
import "./invitations";
import App from "./App";
registerRootComponent(App);
