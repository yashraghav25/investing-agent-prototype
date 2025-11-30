import translator from './utils/translator.js';

const sample = {
  answer: 'This is a sample answer from ML about markets.',
  summary: 'Summary: markets up today due to policy.',
  analysis: {
    final_response: 'Buy stocks in energy sector',
    sector_analyses: {
      energy: 'Energy sector is strong due to oil price rise',
      it: 'IT sector shows steady growth'
    },
    numeric_value: 12345
  }
};

const run = async () => {
  console.log('Detected API key?', !!process.env.GOOGLE_TRANSLATE_API_KEY);
  const translated = await translator.translateResponseKeys(sample, 'hi');
  console.log('translated:', translated);
};

run().catch(err => { console.error(err); process.exit(1); });
