export default function CartSkeleton() {
  return (
    <div className="zivo-bag-matter">
      <div className="zivo-bag-entries">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="zivo-bag-entryitem zivo-bones">
            <div className="zivo-bones-tick" />
            <div className="zivo-bones-photo" />
            <div className="zivo-bones-facts">
              <div className="zivo-bones-titletext" />
              <div className="zivo-bones-optionvar" />
            </div>
            <div className="zivo-bones-units" />
            <div className="zivo-bones-partialsum" />
          </div>
        ))}
      </div>
      <div className="zivo-bag-recap zivo-bones">
        <div className="zivo-bones-recap-headingtext" />
        <div className="zivo-bones-recap-rank" />
        <div className="zivo-bones-recap-rank" />
        <div className="zivo-bones-recap-grand" />
        <div className="zivo-bones-ctl" />
      </div>
    </div>
  );
}
