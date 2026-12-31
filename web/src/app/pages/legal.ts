// The legal pages. They describe what the app really stores: change them when that changes.
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Document } from '../document';
import { CONTACT_EMAIL, OWNER } from '../owner';
import { loadTelemetry } from '../telemetry';

const UPDATED = '29 de diciembre de 2026';

@Component({
  imports: [Document, RouterLink],
  template: `
    <app-document heading="Aviso legal" [updated]="updated">
      <p>RepeatAndLearn es una aplicación web para aprender idiomas repitiendo frases. Es gratuita y no tiene publicidad.</p>
      <h2>Quién la ofrece</h2>
      <ul>
        <li><strong>Responsable:</strong> {{ owner }}</li>
        <li><strong>Correo:</strong> <a [href]="'mailto:' + email">{{ email }}</a></li>
      </ul>
      <h2>Contenidos</h2>
      <p>Las situaciones y la guía de gramática forman parte de la aplicación. Las listas de frases que escribes o importas son tuyas. Las del market las publican quienes usan la aplicación y responden de ellas; puedes denunciarlas desde su ficha. Lo que viene de otros proyectos está en <a routerLink="/creditos">créditos y licencias</a>.</p>
      <p>Si crees que algo de la aplicación vulnera tus derechos, escríbenos y lo revisaremos.</p>
      <h2>Más información</h2>
      <p>El uso de la aplicación se rige por las <a routerLink="/condiciones">condiciones de uso</a>. En <a routerLink="/privacidad">privacidad</a> y <a routerLink="/cookies">cookies</a> explicamos qué guardamos. Se aplica la ley española.</p>
    </app-document>
  `,
})
export class LegalNoticePage {
  protected readonly updated = UPDATED;
  protected readonly owner = OWNER;
  protected readonly email = CONTACT_EMAIL;
}

@Component({
  imports: [Document, RouterLink],
  template: `
    <app-document heading="Privacidad" [updated]="updated">
      <p>Guardamos solo lo que la aplicación necesita para funcionar. No vendemos tus datos, no los usamos para publicidad y no seguimos lo que haces en otras webs.</p>

      <h2>Quién es responsable</h2>
      <p>{{ owner }}. Para cualquier cosa sobre tus datos, escribe a <a [href]="'mailto:' + email">{{ email }}</a>.</p>

      <h2>Qué guardamos</h2>
      <ul>
        <li><strong>Tu cuenta:</strong> el correo, la contraseña cifrada de forma que nadie puede leerla, tus idiomas, tus preferencias y tu zona horaria, para saber qué día es para ti.</li>
        <li><strong>Lo que escribes:</strong> tus listas de frases, actividades, aprendizajes, guías de estudio, notas, vocabulario y favoritas.</li>
        <li><strong>Grupos:</strong> los que creas o en los que estás, lo que compartes en ellos y los correos a los que invitas.</li>
        <li><strong>Lo del market:</strong> tu nick, las listas, situaciones y actividades que publicas, tus valoraciones y reseñas, y lo que denuncias.</li>
        <li><strong>Tu progreso:</strong> los días que practicas y cuánto tiempo dedicas a cada cosa, las páginas, actividades y fichas que haces y las notas que sacas, también en «Oído», «Variaciones» y «Conversación» (no guardamos lo que escribes allí).</li>
        <li><strong>Tus avisos a desarrollo:</strong> mientras la aplicación está en desarrollo, lo que envíes con «Enviar aviso», con la página desde la que lo envías. Lo ven quienes administran, con tu correo.</li>
        <li><strong>Lo que se te oye decir, por escrito:</strong> solo si activas «Corregir mi voz».</li>
        <li><strong>Datos técnicos:</strong> el servidor anota las peticiones que recibe, con la dirección IP, para encontrar fallos y evitar abusos.</li>
      </ul>

      <h2>Tu voz</h2>
      <p>Con «Corregir mi voz», cada grabación se envía a nuestro servidor, se pasa a texto allí mismo y se descarta. No guardamos el audio ni lo usamos para identificarte. Guardamos el texto y la nota para enseñarte tus estadísticas. Con «Solo escuchar» no se graba nada.</p>

      <h2>Para qué y con qué base legal</h2>
      <ul>
        <li><strong>Darte el servicio que pides</strong> al crear la cuenta y al activar la corrección de voz: es necesario para cumplir las condiciones de uso.</li>
        <li><strong>Mantener la aplicación segura</strong> con los datos técnicos: es nuestro interés legítimo.</li>
      </ul>
      <p>El correo solo se usa para confirmar tu cuenta, para entrar y para recuperar la contraseña, para avisarte de las invitaciones a grupos y, si lo activas en «Mi cuenta», para recordarte lo que te toca en tu guía de estudio. No enviamos publicidad.</p>

      <h2>Lo que ven los demás</h2>
      <p>Solo lo que tú publiques: las listas de frases, situaciones y actividades que pones en el market, con su nombre y descripción, y tus reseñas, siempre junto a tu nick. Tu correo no se enseña a las demás personas. En un grupo, quienes están en él ven tu nick y lo que compartes, mientras siga compartido, y la guía de estudio del grupo si lo creaste tú; quien crea un grupo escribe el correo de las personas a las que invita, y solo esa persona lo ve. En un grupo «Teaching», quien lo creó ve además, de cada persona y solo sobre lo compartido en él, cuánto lleva hecho, sus notas medias, su ritmo de audio, el tiempo que le dedica y el último día. En un grupo «Ranking», todo el grupo ve el puesto, los puntos y el tiempo de cada cual en lo compartido. Antes de unirte se te avisa del tipo de grupo, y al salir dejan de verse. Fuera de eso, tus notas, tu progreso y lo que ni publicas ni compartes no los ve nadie más. Quienes administran la aplicación ven el correo y el nick de cada cuenta, lo que se publica en el market y las denuncias, con quién las envía, para poder atenderlas.</p>

      <h2>Quién más interviene</h2>
      <p>La traducción, las voces, el diccionario y la corrección funcionan en nuestro propio servidor: tus frases y tu voz no se envían a otras empresas para eso. Solo intervienen el proveedor donde está alojada la aplicación y el que entrega los correos, que tratan los datos por encargo nuestro.</p>
      @if (errors()) {
        <p>Para encontrar y arreglar fallos, cuando algo falla enviamos a Sentry, que lo guarda en la Unión Europea durante 30 días, qué ha fallado, en qué parte del programa y de qué pantalla, y cuánto tardan las operaciones. No enviamos tu nombre, tu correo, tu dirección IP ni lo que escribes o dices. Lo hacemos por nuestro interés legítimo en que la aplicación funcione.</p>
      }
      @if (usage()) {
        <p>Para saber qué se usa, enviamos a PostHog, que lo guarda en la Unión Europea, qué pantallas y funciones se usan, con datos como el idioma, el nivel o el modo de práctica. No enviamos tu nombre, tu correo, tu dirección IP ni lo que escribes, y no usamos cookies: las visitas de un mismo día se distinguen con un número que cambia cada día y no dice quién eres. Lo hacemos por nuestro interés legítimo en mejorar la aplicación, y puedes apagarlo en <a routerLink="/cuenta">Mi cuenta</a>.</p>
      }
      @if (filter(); as provider) {
        <p>Para comprobar que las frases que añades o corriges, y lo que publicas en el market, son apropiados, los enviamos a {{ provider }}, sin tu nombre ni tu correo. Lo hacemos por nuestro interés legítimo en que no haya contenidos ofensivos. No escribas datos personales en las frases.</p>
      }

      <p>Quienes administran dejan anotado lo que deciden (bloquear, ocultar, cambiar permisos o ajustes), para poder revisarlo.</p>

      <h2>Si conectas un asistente de IA</h2>
      <p>Puedes conectar a tu cuenta un asistente de otra empresa, como Claude o ChatGPT. Es opcional y lo decides tú. Mientras esté conectado, y cuando lo uses, esa empresa recibe lo que el asistente lea de tu cuenta: tus idiomas, listas de frases, actividades, aprendizajes, progreso, vocabulario, notas y favoritas, y lo que otras personas han publicado en el market. No recibe tu correo ni tu contraseña. Lo que haga con esos datos depende de sus condiciones y de su política de privacidad.</p>
      <p>Guardamos el nombre del asistente, lo que le has permitido y cuándo se conectó y se usó por última vez. Puedes desconectarlo cuando quieras en <a routerLink="/cuenta">Mi cuenta</a>.</p>

      <h2>Cuánto tiempo</h2>
      <p>Mientras tengas la cuenta. Al borrarla en <a routerLink="/cuenta">Mi cuenta</a> se borran también tus listas de frases, actividades, notas, progreso, reseñas y lo que tengas publicado. Quien haya añadido una lista tuya del market conserva su copia de las frases, sin tu nombre. Pueden seguir un tiempo en las copias de seguridad, que solo se usan para recuperar la aplicación si algo falla. Si borras una cuenta bloqueada, guardamos una huella de su correo, que no permite leerlo, para que el bloqueo siga si vuelve a crearse. De una reseña oculta guardamos una huella del correo de quien la escribió. De una lista que se ha ocultado del market guardamos una huella del correo de su autor, de su nombre y de sus frases, para que no vuelva a publicarse. Lo hacemos por nuestro interés legítimo en que se cumplan las condiciones de uso. Las sesiones caducan a los 30 días sin usarse. Si pides crear una cuenta y no la confirmas, el enlace caduca en 24 horas y esos datos se borran.</p>

      <h2>Tus derechos</h2>
      <p>Puedes pedir ver, corregir, borrar o llevarte tus datos, y limitar u oponerte a su uso, escribiendo a <a [href]="'mailto:' + email">{{ email }}</a>. Tus listas de frases y actividades las puedes exportar tú desde la aplicación. Si crees que no lo hemos hecho bien, puedes reclamar ante la <a href="https://www.aepd.es" rel="noopener">Agencia Española de Protección de Datos</a>.</p>

      <h2>Menores</h2>
      <p>Hay que tener 14 años o más para crear una cuenta.</p>
    </app-document>
  `,
})
export class PrivacyPage {
  /** Who receives the phrases, only while the second filter is on. */
  protected readonly filter = signal<string | null>(null);

  protected readonly errors = signal(false);
  protected readonly usage = signal(false);

  constructor() {
    void loadTelemetry().then(({ errors, usage }) => {
      this.errors.set(!!errors);
      this.usage.set(usage);
    });
    fetch('/api/phrase-filter')
      .then((response) => response.json())
      .then(({ provider }) => this.filter.set(provider), () => {});
  }

  protected readonly updated = UPDATED;
  protected readonly owner = OWNER;
  protected readonly email = CONTACT_EMAIL;
}

@Component({
  imports: [Document, RouterLink],
  template: `
    <app-document heading="Cookies" [updated]="updated">
      <p>Una cookie es un dato que una web guarda en tu navegador. RepeatAndLearn usa <strong>una sola cookie</strong>, la que mantiene tu sesión, y recuerda en tu navegador algunas cosas que eliges. No hay cookies de publicidad, de analítica ni de otras empresas (ni siquiera cuando contamos el uso de la web), y por eso no te pedimos que las aceptes al entrar.</p>
      <div class="table-box" tabindex="0" role="region" aria-label="Lo que se guarda en tu navegador">
        <table>
          <thead><tr><th>Nombre</th><th>Para qué</th><th>Cuánto dura</th></tr></thead>
          <tbody>
            <tr><td>session (cookie)</td><td>Saber que has entrado en tu cuenta</td><td>Hasta que cierras el navegador, o 30 días desde la última vez si marcas «Mantener la sesión abierta»</td></tr>
            <tr><td>look</td><td>Recordar el tema y los colores de tu cuenta</td><td>Hasta que lo borras</td></tr>
            <tr><td>self-grade, cards</td><td>Recordar si te pones nota al practicar y qué lado de las tarjetas ves primero</td><td>Hasta que lo borras</td></tr>
            <tr><td>usage-off</td><td>Recordar que no quieres que se cuente tu uso, si lo apagas en «Mi cuenta»</td><td>Hasta que lo borras</td></tr>
            <tr><td>grammar-lang</td><td>Recordar en qué idioma lees la gramática</td><td>Hasta que lo borras</td></tr>
            <tr><td>dictionary-recent</td><td>Las últimas palabras que has buscado en el diccionario</td><td>Hasta que lo borras</td></tr>
            <tr><td>help-…</td><td>Recordar qué explicaciones has cerrado</td><td>Hasta que lo borras</td></tr>
            <tr><td>last-practice:…</td><td>Recordar, con el identificador de tu cuenta en el nombre, las frases y la página que practicabas, para continuar desde ahí</td><td>Hasta que lo borras</td></tr>
          </tbody>
        </table>
      </div>
      <h2>Cómo quitarlas</h2>
      <p>Al pulsar «Salir» se borra la cookie de la sesión. El resto lo puedes borrar en los ajustes de tu navegador, en los datos de este sitio. Si bloqueas la cookie, no podrás entrar en tu cuenta.</p>
      <p>Si algún día usamos otras cookies, lo diremos aquí y te preguntaremos antes. En <a routerLink="/privacidad">privacidad</a> explicamos el resto de los datos.</p>
    </app-document>
  `,
})
export class CookiesPage {
  protected readonly updated = UPDATED;
}

@Component({
  imports: [Document, RouterLink],
  template: `
    <app-document heading="Condiciones de uso" [updated]="updated">
      <p>Al crear una cuenta aceptas estas condiciones.</p>
      <h2>El servicio</h2>
      <p>RepeatAndLearn es gratuita y no tiene publicidad. Puede cambiar, fallar o dejar de ofrecerse. Si fuera a cerrar, procuraremos avisar con tiempo para que exportes tus frases.</p>
      <h2>Tu cuenta</h2>
      <ul>
        <li>Tienes que tener 14 años o más y usar un correo tuyo.</li>
        <li>Cuida tu contraseña y no compartas la cuenta.</li>
        <li>Puedes borrarla cuando quieras en <a routerLink="/cuenta">Mi cuenta</a>.</li>
      </ul>
      <h2>Lo que escribes</h2>
      <p>Tus frases, actividades y notas son tuyas. Nos permites guardarlas y tratarlas solo para darte el servicio, por ejemplo para traducirlos o leerlos en voz alta. No importes textos que no tengas derecho a usar.</p>
      <h2>El market</h2>
      <ul>
        <li>Al publicar una lista de frases permites que otras personas la vean, la copien a su cuenta y la usen para practicar. Las copias se quedan con ellas aunque la despubliques o la borres.</li>
        <li>Publica solo textos que tengas derecho a compartir, sin datos personales tuyos ni de otros.</li>
        <li>No publiques contenidos ni reseñas ilegales, ofensivos, engañosos o publicitarios, ni te valores con otras cuentas.</li>
        <li>Podemos ocultar listas y reseñas que no lo cumplan, y bloquear a una cuenta para que no publique mientras se revisa una denuncia o si incumple estas condiciones. Puedes denunciar desde la ficha de cada lista.</li>
      </ul>
      <h2>Lo que no se puede hacer</h2>
      <p>Usar la aplicación para algo ilegal, intentar entrar en cuentas de otras personas o sobrecargar el servicio. Podemos cerrar las cuentas que lo hagan.</p>
      <h2>Traducciones, voces y notas</h2>
      <p>Las traducciones automáticas, las voces y la corrección de voz las hacen programas y pueden equivocarse. La guía de gramática y las situaciones se han preparado con inteligencia artificial y también pueden tener errores. Sirven para practicar, no para un examen oficial ni para traducir documentos importantes.</p>
      <h2>Cambios y ley aplicable</h2>
      <p>Si cambiamos algo importante de estas condiciones, lo avisaremos en la aplicación. Se aplica la ley española, sin quitarte los derechos que tengas como consumidor donde vives. Para cualquier duda, <a routerLink="/contacto">escríbenos</a>.</p>
    </app-document>
  `,
})
export class TermsPage {
  protected readonly updated = UPDATED;
}
