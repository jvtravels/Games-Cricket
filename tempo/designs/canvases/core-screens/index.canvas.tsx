import { Canvas, Storyboard } from "tempo-sdk/canvas";
import Storyboard1 from "./Storyboard1";
import Storyboard2 from "./Storyboard2";
import Storyboard3 from "./Storyboard3";
import Storyboard4 from "./Storyboard4";
import Storyboard5 from "./Storyboard5";
import Storyboard6 from "./Storyboard6";
import Storyboard7 from "./Storyboard7";

export default function CoreScreens() {
  return (
    <Canvas name="core-screens" backgroundColor="#232323">
      <Storyboard id="Home" name="Home" component={Storyboard1} layout={{ x: 0, y: 0 }} />
      <Storyboard id="Market" name="Market" component={Storyboard2} layout={{ x: 450, y: 0 }} />
      <Storyboard id="Bid" name="Bid confirmation" component={Storyboard3} layout={{ x: 900, y: 0 }} />
      <Storyboard id="Squad" name="Squad" component={Storyboard4} layout={{ x: 1350, y: 0 }} />
      <Storyboard id="Live" name="Live match decision" component={Storyboard5} layout={{ x: 1800, y: 0 }} />
      <Storyboard id="Leagues" name="League table" component={Storyboard6} layout={{ x: 2250, y: 0 }} />
      <Storyboard id="Club" name="Club and wallet" component={Storyboard7} layout={{ x: 2700, y: 0 }} />
    </Canvas>
  );
}
