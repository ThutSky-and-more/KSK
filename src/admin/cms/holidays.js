import { holidayPeriod } from '../../school-time.js';

window.CMS?.registerEventListener({
  name: 'preSave',
  handler({ entry }) {
    if (entry.get('path') !== 'content/settings/site.json') return;
    const periods = entry.getIn(['data', 'school_holidays']);
    periods?.forEach((item, index) => {
      const period = item?.toJS() ?? {};
      if (!holidayPeriod(period)) {
        const name = period.name?.trim() || `Ferieziit ${index + 1}`;
        throw new Error(`Prüef «${name}». Jede Ferieziit bruucht en Name und zwei gültigi Date. De letschti Ferietag darf nöd vor em erschte sii.`);
      }
    });
  },
});
