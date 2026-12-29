export default function ProfilePageSkeleton() {
  return (
    <div className="zivo-persona-screen-bones" aria-hidden>
      <div className="zivo-persona-screen-bones-panetabs">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="zivo-persona-screen-bones-panetab zivo-bones-chunk"
          />
        ))}
      </div>
      <div className="zivo-persona-screen-bones-primaryzone">
        <span className="zivo-bones-chunk zivo-bones-stroke" />
        <span className="zivo-bones-chunk zivo-bones-stroke" />
        <span className="zivo-bones-chunk zivo-bones-stroke" />
        <div className="zivo-persona-screen-bones-pane zivo-bones-chunk" />
      </div>
    </div>
  );
}
