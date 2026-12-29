import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Document } from '../document';
import { CONTACT_EMAIL } from '../owner';

@Component({
  imports: [Document, RouterLink],
  template: `
    <app-document heading="Contacto">
      <p>¿Algo no funciona, has visto un error en una frase o tienes una idea? Escríbenos a <a [href]="'mailto:' + email">{{ email }}</a>.</p>
      <p>Si es un fallo, ayuda mucho que cuentes en qué página estabas, qué esperabas que pasara y si usas móvil u ordenador.</p>
      <p>Para borrar tu cuenta no hace falta que nos escribas: lo puedes hacer en <a routerLink="/cuenta">Mi cuenta</a>.</p>
    </app-document>
  `,
})
export class ContactPage {
  protected readonly email = CONTACT_EMAIL;
}

@Component({
  imports: [Document],
  template: `
    <app-document heading="Créditos y licencias">
      <p>RepeatAndLearn se apoya en el trabajo de otras personas, que lo comparten con licencias libres. Gracias.</p>
      <h2>Diccionario</h2>
      <p>Los significados de las palabras salen de <a href="https://www.wikdict.com" rel="noopener">WikDict</a>, de Karl Bartel, con datos de <a href="https://www.wiktionary.org" rel="noopener">Wiktionary</a> a través de DBnary, bajo licencia <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" rel="noopener">CC BY-SA 4.0</a>. Mostramos una selección de las traducciones de cada palabra, ordenadas por uso.</p>
      <h2>Voces</h2>
      <p>Las frases se leen con <a href="https://github.com/OHF-Voice/piper1-gpl" rel="noopener">Piper</a> y estas voces:</p>
      <ul>
        <li><strong>Inglés:</strong> voz de Cori Samuel, hecha con el <a href="https://www.openslr.org/109/" rel="noopener">Hi-Fi Multi-Speaker English TTS Dataset</a> de NVIDIA Corporation, <a href="https://creativecommons.org/licenses/by/4.0/deed.es" rel="noopener">CC BY 4.0</a>.</li>
        <li><strong>Francés:</strong> hecha con el <a href="https://doi.org/10.7488/ds/1705" rel="noopener">corpus SIWIS</a> (2017), de Junichi Yamagishi, Pierre-Edouard Honnet, Philip Garner y Alexandros Lazaridis, <a href="https://creativecommons.org/licenses/by/4.0/deed.es" rel="noopener">CC BY 4.0</a>, y a partir de la voz inglesa.</li>
        <li><strong>Español:</strong> voz «davefx», de <a href="https://github.com/OHF-Voice/voice-datasets" rel="noopener">OHF-Voice</a>, CC0.</li>
        <li><strong>Alemán:</strong> voz de Thorsten Müller, del proyecto <a href="https://github.com/thorstenMueller/Thorsten-Voice" rel="noopener">Thorsten-Voice</a>, CC0.</li>
        <li><strong>Neerlandés:</strong> voz «pim», de <a href="https://github.com/OHF-Voice/voice-datasets" rel="noopener">OHF-Voice</a>, CC0.</li>
      </ul>
      <h2>Traducción y corrección de voz</h2>
      <ul>
        <li><strong>Traducción:</strong> modelos <a href="https://huggingface.co/Helsinki-NLP" rel="noopener">Opus-MT</a> de la Universidad de Helsinki, Apache 2.0 o CC BY 4.0 según el par de idiomas.</li>
        <li><strong>Voz a texto:</strong> modelo <a href="https://github.com/openai/whisper" rel="noopener">Whisper</a> de OpenAI, con <a href="https://github.com/SYSTRAN/faster-whisper" rel="noopener">faster-whisper</a>, MIT.</li>
      </ul>
      <h2>Tipos de letra</h2>
      <p>Figtree, Fredoka, Saira Condensed y Albert Sans, con licencia SIL Open Font License 1.1.</p>
    </app-document>
  `,
})
export class CreditsPage {}
