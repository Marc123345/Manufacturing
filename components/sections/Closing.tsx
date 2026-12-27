import ContactForm from './ContactForm';

/** Section 11: the hero impeller returns, resting on a steel surface under hard side light (persistent canvas). */
export default function Closing() {
  return (
    <section id="closing" data-theme="dark" className="relative z-10 min-h-[100svh]" aria-labelledby="close-h">
      <div className="shell grid min-h-[100svh] content-end gap-10 pb-16 pt-[40svh] md:content-center md:pt-24 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="max-w-[620px]">
          <h2 id="close-h" className="t-h1 mb-6">What would you manufacture closer to home?</h2>
          <p className="t-lead mb-10 text-aluminium">Tell us about your application, operating environment and manufacturing requirements.</p>
          <div className="panel p-5 md:p-7"><ContactForm compact /></div>
        </div>
      </div>
    </section>
  );
}
