/* @ds-bundle: {"format":4,"namespace":"Ternigo","components":[{"name":"Button"},{"name":"Tag"},{"name":"Notice"},{"name":"TextField"},{"name":"PriceBlock"},{"name":"TripCard"},{"name":"ItineraryStep"},{"name":"SocialPost"},{"name":"LowerThird"},{"name":"EndCard"},{"name":"Logo"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }
  function omit(obj, keys) { var out = {}; for (var k in obj) { if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) out[k] = obj[k]; } return out; }

  var ICON_PATHS = {
    info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
    success: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3',
    warning: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01',
    danger: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM15 9l-6 6M9 9l6 6',
    pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    arrow: 'M5 12h14M13 6l6 6-6 6'
  };
  function Icon(props) {
    return h('svg', { width: props.size || 20, height: props.size || 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
      h('path', { d: ICON_PATHS[props.name] }));
  }


  var LOGO_SRC = {
    full: '/_blob/970d36048293400616e64693187573fc',
    symbol: '/_blob/c2bc439caac10a5b4654392b4269ef36'
  };
  function Logo(props) {
    var variant = props.variant || 'full';
    var img = h('img', { className: 'tt-logo-img', src: LOGO_SRC[variant], alt: props.alt == null ? 'Ternigo Trips' : props.alt, style: { width: props.width || (variant === 'full' ? 200 : 64) } });
    return props.onDark ? h('span', { className: 'tt-logo-panel' }, img) : img;
  }

  function Button(props) {
    var variant = props.variant || 'primary';
    var rest = omit(props, ['variant', 'size', 'className', 'children', 'icon']);
    return h('button', Object.assign({ type: 'button' }, rest, { className: cx('tt-btn', 'tt-btn-' + variant, props.size === 'lg' && 'tt-btn-lg', props.className) }),
      props.children, props.icon ? h(Icon, { name: 'arrow', size: 18 }) : null);
  }

  function Tag(props) {
    var tone = props.tone || 'neutral';
    return h('span', { className: cx('tt-tag', tone !== 'neutral' && 'tt-tag-' + tone) }, props.children);
  }

  var NOTICE_WORD = { info: 'Good to know', success: 'Done', warning: 'Check this', danger: 'Something went wrong' };
  function Notice(props) {
    var tone = props.tone || 'info';
    return h('div', { className: 'tt-notice tt-notice-' + tone, role: tone === 'danger' ? 'alert' : 'status' },
      h(Icon, { name: tone, size: 22 }),
      h('div', null,
        h('p', { className: 'tt-notice-title', style: { color: 'inherit' } }, props.title || NOTICE_WORD[tone]),
        props.children ? h('p', null, props.children) : null));
  }

  var fieldCount = 0;
  function TextField(props) {
    var idRef = React.useRef(null);
    if (!idRef.current) { fieldCount += 1; idRef.current = props.id || 'tt-field-' + fieldCount; }
    var id = idRef.current;
    var rest = omit(props, ['label', 'hint', 'error', 'id']);
    var describedBy = props.error ? id + '-err' : (props.hint ? id + '-hint' : undefined);
    return h('div', { className: cx('tt-field', props.error && 'tt-field-error') },
      h('label', { htmlFor: id }, props.label),
      h('input', Object.assign({ id: id, 'aria-invalid': props.error ? 'true' : undefined, 'aria-describedby': describedBy }, rest)),
      props.error
        ? h('span', { id: id + '-err', className: 'tt-field-errmsg' }, h(Icon, { name: 'danger', size: 16 }), props.error)
        : (props.hint ? h('span', { id: id + '-hint', className: 'tt-field-hint' }, props.hint) : null));
  }

  function PriceBlock(props) {
    return h('div', { className: 'tt-price' },
      h('span', { className: 'tt-price-from' }, 'From'),
      h('span', { className: 'tt-price-amount' }, (props.currency || '$') + props.amount),
      h('span', { className: 'tt-price-basis' }, props.basis || 'per person'));
  }

  function Photo(props) {
    return h('div', { className: 'tt-photo' },
      props.src ? h('img', { src: props.src, alt: props.alt || '' }) : [
        h('div', { key: 'h', className: 'tt-photo-horizon' }),
        h('span', { key: 'l', className: 'tt-photo-label' }, 'Photo: ' + (props.alt || 'destination'))
      ]);
  }

  function TripCard(props) {
    return h('a', { className: 'tt-card', href: props.href || '#' },
      h(Photo, { src: props.image, alt: props.imageAlt }),
      h('div', { className: 'tt-card-body' },
        h('span', { className: 'tt-eyebrow' }, props.eyebrow),
        h('h3', { className: 'tt-card-title' }, props.title),
        props.tags && props.tags.length ? h('div', { className: 'tt-tags' }, props.tags.map(function (t) { return h(Tag, { key: t }, t); })) : null,
        h(PriceBlock, { amount: props.priceFrom, currency: props.currency, basis: props.basis })));
  }

  function ItineraryStep(props) {
    return h('div', { className: 'tt-step' },
      h('div', { className: 'tt-step-rail' },
        h('span', { className: 'tt-step-day', 'aria-label': 'Day ' + props.day }, props.day),
        props.last ? null : h('span', { className: 'tt-step-line' })),
      h('div', null,
        h('h4', { className: 'tt-step-title' }, props.title),
        h('p', null, props.children)));
  }

  var SOCIAL_H = { feed: 1350, story: 1920 };
  function SocialPost(props) {
    var format = props.format || 'feed';
    var ground = props.ground || 'photo';
    var scale = props.scale || 0.3;
    var height = SOCIAL_H[format];
    var cls = ground === 'photo' ? 'tt-on-photo' : (ground === 'navy' ? 'tt-on-navy' : 'tt-on-light');
    return h('div', { className: 'tt-social-frame', style: { width: 1080 * scale, height: height * scale } },
      h('div', { className: cx('tt-social', cls), style: { height: height, transform: 'scale(' + scale + ')' } },
        ground === 'photo' ? h(Photo, { src: props.image, alt: props.imageAlt }) : null,
        ground === 'photo' ? h('div', { className: 'tt-social-scrim' }) : null,
        h('div', { className: 'tt-social-inner', style: format === 'story' ? { top: '14%', bottom: '35%', left: '6%', right: '6%' } : null },
          props.eyebrow ? h('span', { className: 'tt-social-eyebrow' }, props.eyebrow) : null,
          h('h2', { className: 'tt-social-headline' }, props.headline),
          props.subhead ? h('p', { className: 'tt-social-sub' }, props.subhead) : null,
          h('div', { className: 'tt-social-foot' },
            h(Logo, { width: 230, onDark: ground !== 'light' }),
            props.cta ? h('span', { className: 'tt-social-cta' }, props.cta) : null)),
        format === 'story' && props.showSafeZone ? h('div', { className: 'tt-social-safe', 'aria-hidden': 'true' }) : null));
  }

  function LowerThird(props) {
    var scale = props.scale || 0.3;
    return h('div', { className: 'tt-social-frame', style: { width: 1920 * scale, height: 1080 * scale } },
      h('div', { className: 'tt-video', style: { transform: 'scale(' + scale + ')' } },
        h(Photo, { src: props.image, alt: props.imageAlt || 'video frame' }),
        h('div', { className: 'tt-lower' },
          h('div', { className: 'tt-lower-line' }),
          h('div', { className: 'tt-lower-name' }, props.name),
          h('div', { className: 'tt-lower-place' }, props.detail))));
  }

  function EndCard(props) {
    var scale = props.scale || 0.3;
    return h('div', { className: 'tt-social-frame', style: { width: 1920 * scale, height: 1080 * scale } },
      h('div', { className: 'tt-video tt-end', style: { transform: 'scale(' + scale + ')' } },
        h('div', { className: 'tt-end-inner' },
          h(Logo, { width: 860, onDark: true }),
          h('div', { className: 'tt-end-horizon' }),
          h('div', { className: 'tt-end-line' }, props.line || 'Explore Beyond.'),
          props.cta ? h('div', { className: 'tt-end-cta' }, props.cta) : null)));
  }

  window.Ternigo = Object.assign(window.Ternigo || {}, {
    Button: Button, Tag: Tag, Notice: Notice, TextField: TextField, PriceBlock: PriceBlock,
    TripCard: TripCard, ItineraryStep: ItineraryStep, SocialPost: SocialPost, LowerThird: LowerThird, EndCard: EndCard, Logo: Logo
  });
})();
