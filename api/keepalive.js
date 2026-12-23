const { rest } = require('./_lib');

// تُستدعى يوميًا من Vercel Cron لكي لا تُيقف Supabase المشروع المجاني بسبب الخمول
module.exports = async (req, res) => {
  try {
    await rest('site_settings?select=id&limit=1');
    res.status(200).send('ok');
  } catch (e) {
    res.status(500).send('fail');
  }
};
