export default function ProductDetailSkeleton() {
  return (
    <div className="zivo-shelf-specsheet-bones" aria-hidden>
      <div className="zivo-shelf-specsheet-matter">
        <div className="zivo-shelf-photos">
          <div className="zivo-bones-chunk zivo-pd-bones-primaryzone-photo" />
          <div className="zivo-shelf-minipics">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="zivo-bones-chunk zivo-pd-bones-mini"
              />
            ))}
          </div>
        </div>

        <div className="zivo-shelf-facts">
          <div className="zivo-bones-chunk zivo-pd-bones-headingtext" />

          <div className="zivo-shelf-asideinfo">
            <div className="zivo-bones-chunk zivo-pd-bones-maker" />
            <div className="zivo-bones-chunk zivo-pd-bones-pillmark" />
          </div>

          <div className="zivo-shelf-labeltags">
            <div className="zivo-bones-chunk zivo-pd-bones-labeltag" />
            <div className="zivo-bones-chunk zivo-pd-bones-labeltag" />
          </div>

          <div className="zivo-pd-bones-strokes">
            <div className="zivo-bones-chunk zivo-pd-bones-stroke" />
            <div className="zivo-bones-chunk zivo-pd-bones-stroke" />
            <div className="zivo-bones-chunk zivo-pd-bones-stroke zivo-pd-bones-stroke-brief" />
          </div>

          <div className="zivo-bones-chunk zivo-pd-bones-cost" />

          <div className="zivo-optionvar-cluster">
            <div className="zivo-bones-chunk zivo-pd-bones-caption" />
            <div className="zivo-optionvar-choiceitems">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="zivo-bones-chunk zivo-pd-bones-choiceitem"
                />
              ))}
            </div>
          </div>

          <div className="zivo-shelf-acts">
            <div className="zivo-units-savelist-rank">
              <div className="zivo-bones-chunk zivo-pd-bones-units" />
              <div className="zivo-bones-chunk zivo-pd-bones-savelist" />
            </div>
            <div className="zivo-bones-chunk zivo-pd-bones-ctl" />
            <div className="zivo-bones-chunk zivo-pd-bones-ctl" />
          </div>
        </div>
      </div>

      <div className="zivo-shelf-specsheet-bandsec">
        <div className="zivo-bones-chunk zivo-pd-bones-headline" />
        <div className="zivo-pd-bones-strokes">
          <div className="zivo-bones-chunk zivo-pd-bones-stroke" />
          <div className="zivo-bones-chunk zivo-pd-bones-stroke" />
          <div className="zivo-bones-chunk zivo-pd-bones-stroke zivo-pd-bones-stroke-brief" />
        </div>
      </div>
    </div>
  );
}
