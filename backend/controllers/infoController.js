// backend/controllers/infoController.js
//
// Serves structured informational content for the Insurance & Safety
// section (spec section 20). This is intentionally static/informational
// content, not computed data - but it's served from the backend (not
// hardcoded in the frontend) so it can be updated in one place without
// a frontend redeploy, same as any real content-driven app section.

const INSURANCE_SAFETY_INFO = {
  overview: 'ShareRide-AI does not currently provide its own insurance coverage, and rides are not covered by any commercial insurance policy through this application. The information below describes what a full insurance program would cover once one is in place, so you know exactly what protection exists today versus what is planned.',
  policyOverview: {
    status: 'Not yet active',
    plannedTiers: [
      {
        name: 'Third-Party Liability',
        coversWho: 'Passengers, drivers, and third parties',
        summary: 'Covers legal liability for injury or property damage caused to others during an active, in-app ride.',
      },
      {
        name: 'Personal Accident Cover',
        coversWho: 'Passengers and drivers',
        summary: 'Covers medical costs and compensation for accidental injury sustained during an active ride.',
      },
      {
        name: 'Vehicle Damage Cover',
        coversWho: 'Drivers',
        summary: 'Covers repair costs for the driver\'s vehicle following an accident during an active ride.',
      },
    ],
  },
  perVehicleType: {
    disclaimer: 'No insurance product is connected to this app for ANY vehicle type yet. This section is purely illustrative, describing how coverage typically differs by vehicle category if/when a real insurance program is activated - it is not a live or purchasable policy.',
    types: [
      {
        vehicleType: 'BIKE',
        label: 'Bike',
        typicalFocus: 'Personal accident cover for the rider and passenger; lower vehicle-damage exposure than enclosed vehicles.',
      },
      {
        vehicleType: 'AUTO',
        label: 'Auto-rickshaw',
        typicalFocus: 'Third-party liability plus personal accident cover; shared-ride passenger cover for multiple riders in one trip.',
      },
      {
        vehicleType: 'CAR',
        label: 'Car',
        typicalFocus: 'Third-party liability, personal accident cover, and vehicle damage cover, reflecting higher repair costs than a bike or auto.',
      },
      {
        vehicleType: 'SUV',
        label: 'SUV',
        typicalFocus: 'Same coverage categories as Car, typically with a higher vehicle-damage sum insured given the vehicle\'s higher value and passenger capacity.',
      },
    ],
  },
  insurance: {
    disclaimer: 'No insurance product is connected to this app yet. Any insurance references on this page are informational only, describing what a full-coverage rollout would include.',
    whatARealServiceWouldInclude: [
      'Third-party liability coverage during active rides',
      'Personal accident cover for passengers and drivers',
      'Vehicle damage coverage',
    ],
  },
  accidentReporting: {
    howItWorksHere: 'Use the "Report an Issue" feature (Complaints) to file an accident report. It is logged as a SAFETY-category complaint for admin review.',
    disclaimer: 'This does NOT contact emergency services or insurance providers automatically. In a real accident, contact local emergency services and your own insurer directly.',
  },
  requiredDocumentsForRealService: [
    'Valid driving license', 'Vehicle registration certificate (RC)',
    'Valid vehicle insurance', 'Driver ID proof',
  ],
  claimProcessInformational: [
    '1. Report the incident immediately to local authorities if needed',
    '2. File a report through this app\'s complaint system for record-keeping',
    '3. Our support team reviews documentation and follows up on next steps',
  ],
  support: {
    inAppSupport: 'Use ShareBot or the Complaint system for any issue.',
    disclaimer: 'Our support team reviews reports as they come in; for life-threatening emergencies, always contact local emergency services first.',
  },
};

function getInsuranceSafetyInfo(req, res) {
  res.status(200).json(INSURANCE_SAFETY_INFO);
}

module.exports = { getInsuranceSafetyInfo };