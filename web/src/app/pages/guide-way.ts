import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WAYS, WayId } from '../guide-ways';
import { ICONS, Icon } from '../icon';

/** The steps of one way. The small drawings of the screens only illustrate what is written, so they are not read out. */
@Component({
  imports: [Icon, RouterLink],
  template: `
    @let current = shown();
    <div [class]="'page guide way-' + current.id">
      <a class="button go-back" routerLink="/como-funciona">¿Qué puedes hacer?</a>
      <div class="guide-title">
        <span class="g-dot"><app-icon [path]="current.icon" /></span>
        <div><h1>{{ current.name }}</h1><p class="lead">{{ current.lead }}</p></div>
      </div>

      @switch (current.id) {
        @case ('biblioteca') {
          <ol class="guide-steps to-fork">
            <li>
              <span class="g-num" aria-hidden="true">1</span>
              <div><h2>Abre la Biblioteca</h2><p class="hint">En «Situaciones», pulsa «Market».</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="chips"><span class="g-pill">Mías</span><span class="g-pill on">Market</span></div>
                <div class="g-line"><app-icon [path]="icons.phrases" />Frases</div>
                <div class="g-line on"><app-icon [path]="icons.talk" />Situaciones</div>
                <div class="g-line"><app-icon [path]="icons.edit" />Actividades</div>
                <div class="g-line"><app-icon [path]="icons.image" />Fichas</div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">2</span>
              <div><h2>Añade la que quieras</h2><p class="hint">Queda guardada en «Mías».</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.talk" />Hotel y alojamiento<b>✓ En «Mías»</b></div>
                <div class="g-line"><app-icon [path]="icons.talk" />El médico<b>Añadir</b></div>
                <div class="g-line"><app-icon [path]="icons.talk" />Tiendas y ropa<b>Añadir</b></div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">3</span>
              <div><h2>Practica</h2><p class="hint">Ábrela y elige cómo.</p></div>
              <div class="g-shot" aria-hidden="true">
                <strong>¿Cómo quieres practicar?</strong>
                <div class="g-line"><app-icon [path]="icons.voice" />Repetir<app-icon [path]="icons.go" /></div>
                <div class="g-line"><app-icon [path]="icons.listen" />Oído<app-icon [path]="icons.go" /></div>
                <div class="g-line"><app-icon [path]="icons.talk" />Conversación<app-icon [path]="icons.go" /></div>
              </div>
            </li>
          </ol>
          <ul class="guide-fork" aria-label="Y después">
            <li>
              <div><h2>Repaso</h2><p class="hint">Vuelven las frases que fallas, tus favoritas y tus palabras.</p></div>
              <div class="mini-list" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.review" />Frases<b>5</b></div>
                <div class="g-line"><app-icon [path]="icons.dictionary" />Palabras<b>8</b></div>
              </div>
            </li>
            <li>
              <div><h2>Mi progreso</h2><p class="hint">Qué días has estudiado y cuánto tiempo.</p></div>
              <div class="g-bars" aria-hidden="true">
                @for (day of days; track day.name) { <span><i [style.height.%]="day.height"></i>{{ day.name }}</span> }
              </div>
            </li>
          </ul>
        }
        @case ('frases') {
          <ol class="guide-steps to-fork">
            <li>
              <span class="g-num" aria-hidden="true">1</span>
              <div><h2>Crea una lista</h2><p class="hint">Ponle un nombre y un nivel.</p></div>
              <div class="g-shot" aria-hidden="true">
                <b>Nombre</b><div class="g-box">Mi viaje a Londres</div>
                <b>Nivel</b><div class="chips"><span class="g-pill on">inicial</span></div>
                <span class="g-fake">Crear y añadir frases</span>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">2</span>
              <div><h2>Escribe o importa</h2><p class="hint">Una a una, o todas desde un fichero.</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-box">Tengo una reserva</div>
                <span class="g-fake">Guardar la frase</span>
                <b>O importa un fichero</b>
                <div class="g-line"><app-icon [path]="icons.file" />TXT, CSV, Excel o JSON</div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">3</span>
              <div><h2>Tradúcelas</h2><p class="hint">A mano o con el traductor. Después, pulsa «Listo para practicar».</p></div>
              <div class="g-shot" aria-hidden="true">
                <span>Tengo una reserva</span>
                <div class="g-line"><app-icon [path]="icons.languages" />I have a reservation</div>
                <div class="g-bar"><i style="width: 100%"></i></div>
                <span class="g-fake">Listo para practicar</span>
              </div>
            </li>
          </ol>
          <ul class="guide-fork three" aria-label="Qué hacer con tu lista">
            <li><span class="g-dot"><app-icon [path]="icons.voice" /></span><div><h2>Practícala</h2><p class="hint">Está en «Biblioteca», en «Mías».</p></div></li>
            <li><span class="g-dot"><app-icon [path]="icons.book" /></span><div><h2>Añádela a un aprendizaje</h2><p class="hint">Junto a lo demás que estudias.</p></div></li>
            <li><span class="g-dot"><app-icon [path]="icons.group" /></span><div><h2>Compártela en un grupo</h2><p class="hint">Para que la practiquen más personas.</p></div></li>
          </ul>
        }
        @case ('aprendizaje') {
          <ol class="guide-steps to-fork">
            <li>
              <span class="g-num" aria-hidden="true">1</span>
              <div><h2>Créalo</h2><p class="hint">Elige el idioma, un título y tu nivel.</p></div>
              <div class="g-shot" aria-hidden="true">
                <b>¿Qué idioma quieres aprender?</b>
                <div class="chips"><span class="g-pill on">Inglés</span><span class="g-pill">Francés</span><span class="g-pill">Alemán</span></div>
                <b>Título</b><div class="g-box">Inglés para viajar</div>
                <span class="g-fake">Crear el aprendizaje</span>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">2</span>
              <div><h2>Añade cosas</h2><p class="hint">Tuyas o ya preparadas, y cuando quieras.</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.phrases" />Frases<b>+ Añadir</b></div>
                <div class="g-line"><app-icon [path]="icons.talk" />Situaciones<b>+ Añadir</b></div>
                <div class="g-line"><app-icon [path]="icons.edit" />Actividades<b>+ Añadir</b></div>
                <div class="g-line"><app-icon [path]="icons.image" />Fichas<b>+ Añadir</b></div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">3</span>
              <div><h2>Practica</h2><p class="hint">Ves cuánto llevas y sigues donde lo dejaste.</p></div>
              <div class="g-shot" aria-hidden="true">
                <strong>Inglés para viajar</strong>
                <span>Llevas un 40 % de las frases</span>
                <div class="g-bar"><i style="width: 40%"></i></div>
                <div class="g-line"><app-icon [path]="icons.talk" />Hotel y alojamiento<b>En marcha</b></div>
                <span class="g-fake">Continuar</span>
              </div>
            </li>
          </ol>
          <ul class="guide-fork" aria-label="Dos maneras de seguirlo">
            <li>
              <div><h2>A tu ritmo</h2><p class="hint">Cada día eliges tú qué practicar.</p></div>
              <div class="mini-list" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.phrases" />Mis frases</div>
                <div class="g-line"><app-icon [path]="icons.talk" />El médico</div>
                <div class="g-line"><app-icon [path]="icons.image" />La calle</div>
              </div>
            </li>
            <li>
              <div><h2>Con guía de estudio</h2><p class="hint">Un calendario te dice qué toca cada día.</p></div>
              <div class="g-week" aria-hidden="true">
                <span>L<i class="way-biblioteca"></i><i class="way-frases"></i></span><span>M<i class="way-aprendizaje"></i></span>
                <span>X<i class="way-biblioteca"></i><i class="way-grupo"></i></span><span>J<i class="way-frases"></i></span>
                <span>V<i class="way-biblioteca"></i><i class="way-aprendizaje"></i></span>
              </div>
            </li>
          </ul>
          <h2>Cómo funciona la guía de estudio</h2>
          <ol class="guide-steps">
            <li>
              <span class="g-num" aria-hidden="true">1</span>
              <div><h3>Diséñala</h3><p class="hint">En el ordenador, con «Guía de estudio», dentro de tu aprendizaje. Arrastra lo que tienes al calendario, o pulsa «+».</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.phrases" />Mis frases<b>+</b></div>
                <div class="g-week">
                  <span>L<i class="way-frases"></i></span><span>M<i class="way-biblioteca"></i></span><span>X<i class="way-frases"></i></span>
                  <span>J<i class="way-aprendizaje"></i></span><span>V<i class="way-biblioteca"></i></span>
                </div>
                <span class="g-fake">Guardar guía</span>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">2</span>
              <div><h3>Haz lo de cada día</h3><p class="hint">Está en Inicio, en «Hoy te toca», también en el móvil. Se marca solo al terminarlo.</p></div>
              <div class="g-shot" aria-hidden="true">
                <strong>Hoy te toca</strong>
                <div class="g-line"><app-icon [path]="icons.phrases" />Mis frases<b>Hecha a tiempo</b></div>
                <div class="g-line"><app-icon [path]="icons.talk" />El médico<b>Para hoy</b></div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">3</span>
              <div><h3>Si te atrasas, recupera</h3><p class="hint">Tienes hasta el domingo. «Reorganizar» reparte lo que falta entre los días que quedan.</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.talk" />El médico<span class="g-soon">Atrasada</span></div>
                <span class="g-fake">Reorganizar</span>
              </div>
            </li>
          </ol>
          <section class="panel stack" aria-labelledby="done-title">
            <h2 id="done-title">Qué cuenta como hecho</h2>
            <ul class="guide-know">
              <li><strong>Listas y situaciones:</strong> cada página que haces entera con «Repetir», con o sin corrección de voz.</li>
              <li><strong>Actividades:</strong> resolver todos los ejercicios.</li>
              <li><strong>Fichas:</strong> pulsar todas las palabras.</li>
              <li><strong>Si quieres un aviso,</strong> actívalo en «Mi cuenta»: un correo al día como mucho, si queda algo por hacer.</li>
            </ul>
          </section>
          <section class="panel stack" aria-labelledby="know-title">
            <h2 id="know-title">Bueno saber</h2>
            <ul class="guide-know">
              <li><strong>Puedes tener varios:</strong> uno por idioma, o varios del mismo con distinto tema o nivel.</li>
              <li><strong>Lo que practicas cuenta en todos</strong> los aprendizajes del mismo idioma que lo tengan.</li>
              <li><strong>Mi cuaderno y el repaso son de cada idioma:</strong> los mismos en todos sus aprendizajes.</li>
            </ul>
          </section>
        }
        @case ('grupo') {
          <section class="guide-share" aria-label="Cómo es un grupo">
            <div class="mini-list">
              <h2>Lo que tienes tú</h2>
              <div class="g-line"><app-icon [path]="icons.phrases" />Listas de frases</div>
              <div class="g-line"><app-icon [path]="icons.talk" />Situaciones</div>
              <div class="g-line"><app-icon [path]="icons.edit" />Actividades</div>
            </div>
            <span class="arrow" aria-hidden="true"></span>
            <div class="group-box">
              <img src="/grupos/normal.svg" alt="" width="340" height="221" />
              <div><strong>El grupo</strong><p class="hint">Aquí está lo que compartís.</p></div>
            </div>
            <span class="arrow" aria-hidden="true"></span>
            <div class="mini-list">
              <h2>Quienes lo practican</h2>
              @for (person of people; track person.name) {
                <div class="g-line g-person"><span class="g-face" aria-hidden="true">{{ person.name[0] }}</span><p><strong>{{ person.name }}</strong><span class="hint">{{ person.how }}</span></p></div>
              }
            </div>
          </section>
          <ol class="guide-steps">
            <li>
              <span class="g-num" aria-hidden="true">1</span>
              <div><h2>Crea el grupo</h2><p class="hint">Ponle un nombre y elige el idioma.</p></div>
              <div class="g-shot" aria-hidden="true">
                <b>Nombre del grupo</b><div class="g-box">Inglés para viajar</div>
                <b>Idioma que se aprende</b><div class="g-box">Inglés</div>
                <span class="g-fake">Crear grupo</span>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">2</span>
              <div><h2>Invita por correo</h2><p class="hint">Solo entra quien acepta la invitación.</p></div>
              <div class="g-shot" aria-hidden="true">
                <b>Invitar por correo</b><div class="g-box">luis&#64;ejemplo.com</div>
                <span class="g-fake">Invitar</span>
                <div class="g-line"><app-icon [path]="icons.mail" />Marta<span class="g-soon">sin contestar</span></div>
              </div>
            </li>
            <li>
              <span class="g-num" aria-hidden="true">3</span>
              <div><h2>Comparte</h2><p class="hint">Tus listas, situaciones y actividades.</p></div>
              <div class="g-shot" aria-hidden="true">
                <div class="g-line"><app-icon [path]="icons.phrases" />Mis frases<b>Compartir</b></div>
                <div class="g-line"><app-icon [path]="icons.talk" />El médico<b>Compartir</b></div>
                <div class="g-line"><app-icon [path]="icons.edit" />En la cafetería<b>Compartir</b></div>
              </div>
            </li>
          </ol>
          <section class="panel stack" aria-labelledby="group-know-title">
            <h2 id="group-know-title">Bueno saber</h2>
            <ul class="guide-know">
              <li><strong>Se te ve por tu nick,</strong> nunca por tu correo. Se pone en «Mi cuenta».</li>
              <li><strong>Lo compartido no se publica:</strong> solo lo ve el grupo, y puedes quitarlo cuando quieras.</li>
              <li><strong>Puede tener una guía de estudio:</strong> la diseña quien creó el grupo, en el ordenador, y cada persona ve en «Hoy te toca» lo suyo.</li>
              <li><strong>Quién ve tu progreso depende del tipo de grupo,</strong> y se te avisa antes de unirte. En uno «Normal», nadie. En uno «Teaching», quien lo creó: cuánto llevas, tus notas medias, tu tiempo y el último día. En uno «Ranking», todo el grupo ve tu puesto, tus puntos y tu tiempo. Siempre es solo de lo compartido en él.</li>
            </ul>
          </section>
        }
      }

      <a class="button primary start guide-go" [routerLink]="current.go.link" [queryParams]="current.go.query">{{ current.go.name }}</a>
    </div>
  `,
})
export class GuideWayPage {
  protected readonly icons = ICONS;
  /** Which one, from the route. */
  readonly way = input.required<WayId>();
  protected readonly shown = computed(() => WAYS.find((way) => way.id === this.way())!);
  protected readonly people = [
    { name: 'Tú', how: 'a tu ritmo' },
    { name: 'Luis', how: 'a su ritmo' },
    { name: 'Marta', how: 'a su ritmo' },
  ];
  protected readonly days = [
    { name: 'L', height: 40 }, { name: 'M', height: 65 }, { name: 'X', height: 25 }, { name: 'J', height: 80 }, { name: 'V', height: 55 },
  ];
}
