/**
 * Arma el código de inserción de un posteo a partir de su link (lo que da "Copiar enlace"
 * en las apps del celular). Mismo HTML que genera cada red en "Insertar" desde la PC.
 *
 * Devuelve { html } si lo reconoce, o { error } con el mensaje para mostrar al usuario.
 */

const ERROR_NO_RECONOCIDO =
    'No reconocemos ese link. Pegá el link de un posteo de Instagram, X, YouTube o Facebook, o el código de inserción.';

const ERROR_LINK_CORTO =
    'Es un link corto: abrilo en el navegador, copiá el link completo de la publicación y pegalo de nuevo.';

// Facebook no deja insertar sus links de compartir (facebook.com/share/…, fb.watch): ni su
// plugin ni un pedido desde el servidor los resuelven. Hay que usar el link completo.
const ERROR_LINK_CORTO_FACEBOOK =
    'Facebook no permite insertar links de "Compartir" (facebook.com/share/…). Abrí el link en el navegador del celular (no en la app de Facebook), copiá la dirección completa de la barra y pegala acá.';

// Los ids se extraen con regex de [\w-] y el href de Facebook va con encodeURIComponent:
// nada de lo que se interpola en el HTML puede traer comillas ni etiquetas.

const instagram = (url) => {
    const match = url.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/);
    if (!match) return null;
    const tipo = match[1] === 'reels' ? 'reel' : match[1];
    const permalink = `https://www.instagram.com/${tipo}/${match[2]}/`;
    return {
        html:
            `<blockquote class="instagram-media" data-instgrm-captioned data-instgrm-permalink="${permalink}?utm_source=ig_embed" data-instgrm-version="14">` +
            `<a href="${permalink}?utm_source=ig_embed" target="_blank" rel="noopener">Ver esta publicación en Instagram</a></blockquote>` +
            '<script async src="https://www.instagram.com/embed.js"></script>',
    };
};

const twitter = (url) => {
    const match = url.pathname.match(/^\/(\w+)\/status(?:es)?\/(\d+)/);
    if (!match) return null;
    const enlace = `https://twitter.com/${match[1]}/status/${match[2]}`;
    return {
        html:
            `<blockquote class="twitter-tweet"><a href="${enlace}"></a></blockquote>` +
            '<script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>',
    };
};

const youtube = (url, host) => {
    let id = null;
    if (host === 'youtu.be') {
        id = url.pathname.slice(1).split('/')[0];
    } else if (url.pathname === '/watch') {
        id = url.searchParams.get('v');
    } else {
        id = url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return null;
    return {
        html:
            `<iframe width="560" height="315" src="https://www.youtube.com/embed/${id}" title="YouTube video player" frameborder="0" ` +
            'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
            'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>',
    };
};

const facebook = (url) => {
    const ruta = url.pathname;
    if (/^\/share\//.test(ruta)) return { error: ERROR_LINK_CORTO_FACEBOOK };

    const esVideo = /\/videos\/|^\/watch\/?$|^\/reel\//.test(ruta);
    const esPosteo = /\/posts\/|\/photos?\/|^\/permalink\.php$|^\/photo\.php$|^\/story\.php$/.test(ruta);
    if (!esVideo && !esPosteo) return null;

    const limpio = new URL(`https://www.facebook.com${ruta}`);
    ['story_fbid', 'id', 'v', 'fbid', 'set'].forEach((clave) => {
        const valor = url.searchParams.get(clave);
        if (valor) limpio.searchParams.set(clave, valor);
    });
    const href = encodeURIComponent(limpio.toString());

    const html = esVideo
        ? `<iframe src="https://www.facebook.com/plugins/video.php?href=${href}&show_text=false&width=560" width="560" height="314" ` +
          'scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe>'
        : `<iframe src="https://www.facebook.com/plugins/post.php?href=${href}&show_text=true&width=500" width="500" height="600" ` +
          'scrolling="no" frameborder="0" allowfullscreen="true" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe>';
    return { html };
};

export const esLink = (texto) => /^https?:\/\/\S+$/i.test(texto.trim());

export const embebidoDesdeUrl = (texto) => {
    let url;
    try {
        url = new URL(texto.trim());
    } catch {
        return { error: ERROR_NO_RECONOCIDO };
    }

    const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, '');
    let resultado = null;

    if (host === 'instagram.com') resultado = instagram(url);
    else if (host === 'twitter.com' || host === 'x.com') resultado = twitter(url);
    else if (host === 'youtube.com' || host === 'youtu.be') resultado = youtube(url, host);
    else if (host === 'facebook.com') resultado = facebook(url);
    else if (host === 'fb.watch') resultado = { error: ERROR_LINK_CORTO_FACEBOOK };
    else if (host === 't.co') resultado = { error: ERROR_LINK_CORTO };

    return resultado || { error: ERROR_NO_RECONOCIDO };
};
