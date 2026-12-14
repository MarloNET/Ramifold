import { messages } from "../text/messages";
import { Banner } from "./Banner";

// MSG-013 (TechSpec 2.2, 2.16; UI-001/UI-003 server-down): permanent error banner without a close button. In the
// window it stands above the header in full width (`window`); in open dialogs it is the dialog banner.

export function ServerDownBanner({ window = false }: { window?: boolean }) {
  const banner = <Banner variant="error">{messages["MSG-013"]}</Banner>;
  return window ? <div className="server-down-banner">{banner}</div> : banner;
}
