import { getObjectPosition, getPlaceholder } from 'solid-sanity-image'
import { Image, Source } from './sanity-image.ts'

// The result of this query: `image { crop, hotspot, asset->{ _id, metadata { lqip, isOpaque } } }`.
const image = {
  asset: {
    _id: 'image-fdb8b58e8cb1c84e07cda7ffcfd52e22335d62dc-2688x1512-jpg',
    metadata: {
      isOpaque: true,
      lqip: 'data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAALABQDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAAQFAv/EACEQAAICAgIBBQAAAAAAAAAAAAECAAMEERIVIQUiMTJh/8QAFgEBAQEAAAAAAAAAAAAAAAAAAwQF/8QAGxEAAgMAAwAAAAAAAAAAAAAAAAECBDETUWH/2gAMAwEAAhEDEQA/AKnpeFVVs34a2VsvHanZH7KPX4oTiCQh8BXEUwvawCkgSurtoeZmStPCyNdaL9RiqFVaQQB8wm7LbOX3MIDseDcD7P/Z',
    },
  },
  crop: { top: 0.05, bottom: 0.08, left: 0, right: 0 },
  hotspot: { x: 0.28, y: 0.3, width: 0.28, height: 0.38 },
}
const alt = 'Oil painting of sunlit cumulus clouds in a blue and golden sky'
const sizes = '(width >= 48rem) 50vw, 100vw'

export function App() {
  return (
    <>
      <h1>solid-sanity-image</h1>
      <main>
        <figure>
          <figcaption>The editor's crop</figcaption>
          <Image src={image} alt={alt} sizes={sizes} />
        </figure>

        <figure>
          <figcaption>Square, around the hotspot</figcaption>
          <Image src={image} alt={alt} width={1200} height={1200} sizes={sizes} />
        </figure>

        <figure>
          <figcaption>Art direction: 16/9 on wide screens, square on small ones</figcaption>
          <picture>
            <Source media="(width >= 48rem)" src={image} width={1600} height={900} sizes="50vw" />
            <Image src={image} alt={alt} width={800} height={800} sizes="100vw" />
          </picture>
        </figure>

        <figure>
          <figcaption>Fixed width, blurred</figcaption>
          <Image src={image} alt={alt} width={240} modifiers={{ blur: 50 }} />
        </figure>

        <figure>
          <figcaption>
            Shaped by CSS, with a placeholder: slow down the network to see it
          </figcaption>
          <Image
            src={image}
            alt={alt}
            sizes="50vw"
            style={{
              height: '240px',
              'object-fit': 'cover',
              'object-position': getObjectPosition(image),
              background: getPlaceholder(image),
            }}
          />
        </figure>
      </main>
    </>
  )
}
