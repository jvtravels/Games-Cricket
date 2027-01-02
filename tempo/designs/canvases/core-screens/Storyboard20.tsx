import { CommentaryFeed } from "@/features/screens/commentary";

export default function Storyboard20() {
  return (
    <div style={{ width: 390, height: 780, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <CommentaryFeed audio={true} />
    </div>
  );
}
