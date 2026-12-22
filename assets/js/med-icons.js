/**
 * Medical category icons.
 * 24x24 grid, 1.6 stroke, rounded. `t` = soft tint fill, `n` = no outline.
 * Usage:  MedIcons.svg('capsule')   MedIcons.list   MedIcons.groups
 */
(function (root) {
  'use strict';
  const I = (id, label, group, keys, body) => ({ id, label, group, keys, body });
  const list = [
    /* ───────── Medicines & forms ───────── */
    I('tablet', 'Tablets', 'Medicines', 'pill tablet round oral', '<circle class="t" cx="12" cy="12" r="8"/><path d="M6.4 17.6 17.6 6.4"/><path d="M8.2 8.6a4.6 4.6 0 0 1 1.6-1.4"/>'),
    I('capsule', 'Capsules', 'Medicines', 'capsule softgel oral', '<g transform="rotate(-45 12 12)"><rect x="2.5" y="7.5" width="19" height="9" rx="4.5"/><path class="t n" d="M12 7.5h5a4.5 4.5 0 0 1 0 9h-5z"/><path d="M12 7.5v9"/></g>'),
    I('blister', 'Blister packs', 'Medicines', 'strip pack blister tablets', '<rect x="3" y="4.5" width="18" height="15" rx="3"/><circle class="t" cx="8.2" cy="9.4" r="2"/><circle class="t" cx="15.8" cy="9.4" r="2"/><circle class="t" cx="8.2" cy="14.8" r="2"/><circle class="t" cx="15.8" cy="14.8" r="2"/>'),
    I('syrup', 'Syrups & suspensions', 'Medicines', 'syrup liquid bottle suspension cough', '<rect x="9" y="2.5" width="6" height="3" rx="1"/><path class="t" d="M10 5.5v2.7L7.5 10.8V19a2 2 0 0 0 2 2h5a2 2 0 0 0 2-2v-8.2L14 8.2V5.5z"/><path d="M7.5 14h9M7.5 18h9"/>'),
    I('dropper', 'Drops', 'Medicines', 'drops dropper pediatric tincture', '<rect x="10" y="2.5" width="4" height="5" rx="2"/><path d="M8.5 7.5h7v2h-7z"/><path class="t" d="M9.5 9.5h5v2.2c1.5.8 2.5 2 2.5 3.8V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-3.5c0-1.8 1-3 2.5-3.8z"/><path d="M12 14.2c-1.1 1.4-1.7 2.2-1.7 3a1.7 1.7 0 0 0 3.4 0c0-.8-.6-1.6-1.7-3z"/>'),
    I('syringe', 'Injectables', 'Medicines', 'injection syringe needle', '<g transform="rotate(45 12 12)"><rect class="t" x="6" y="9.5" width="10" height="5" rx="1"/><path d="M6 12H3M3 10v4M16 8.5v7M16 12h5.5M9 9.5v1.8M11.5 9.5v1.2M14 9.5v1.8"/></g>'),
    I('vial', 'Vials & ampoules', 'Medicines', 'vial ampoule injection liquid', '<rect x="8.5" y="2.5" width="7" height="3" rx="1"/><path d="M9.5 5.5v2L8 9.5V19a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9.5l-1.5-2v-2"/><path class="t n" d="M8 13h8v6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/>'),
    I('inhaler', 'Inhalers', 'Medicines', 'inhaler asthma puffer respiratory', '<rect class="t" x="6" y="3" width="8" height="17" rx="2"/><path d="M6 8.5h8"/><path d="M14 15.5h5a1.5 1.5 0 0 1 1.5 1.5v.5a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M17 10l2.5-1.5M17.5 6.5H21"/>'),
    I('nasal', 'Nasal sprays', 'Medicines', 'nasal spray nose', '<rect x="10.5" y="3" width="3" height="3.5" rx=".8"/><path d="M9 6.5h6v2.5H9z"/><path class="t" d="M8.5 9h7v10a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2z"/><path d="M6 4l2.5 1M5.5 7.5H8M18 4l-2.5 1M18.5 7.5H16"/>'),
    I('sachet', 'Sachets & ORS', 'Medicines', 'sachet ors powder rehydration', '<rect class="t" x="4.5" y="5" width="15" height="14" rx="1.2"/><path d="M4.5 7.5h15M4.5 16.5h15"/><path d="M12 10.5l-1.5 2.2a1.7 1.7 0 1 0 3 0z"/>'),
    I('tube', 'Ointments', 'Medicines', 'ointment tube gel topical', '<path d="M7 3.5h10M8 3.5v1.2M10 3.5v1.2M12 3.5v1.2M14 3.5v1.2M16 3.5v1.2"/><path class="t" d="M7 4.7h10l-1.1 10.6H8.1z"/><rect x="9.5" y="15.3" width="5" height="5.2" rx="1.2"/><path d="M10.5 9.5h3"/>'),
    I('jar', 'Creams & balms', 'Medicines', 'cream jar balm lotion', '<rect x="4.5" y="4.5" width="15" height="4.5" rx="1.3"/><path class="t" d="M5.5 9h13v8.5a2.5 2.5 0 0 1-2.5 2.5H8a2.5 2.5 0 0 1-2.5-2.5z"/><path d="M9 14h6"/>'),
    I('drip', 'IV fluids', 'Medicines', 'iv drip infusion fluid saline', '<path d="M12 2.5V5M9 2.5h6"/><path class="t" d="M8 5h8v9a4 4 0 0 1-8 0z"/><path d="M12 18v3.5"/><path d="M12 8c-1 1.4-1.5 2-1.5 2.7a1.5 1.5 0 0 0 3 0C13.5 10 13 9.4 12 8z"/>'),
    I('mortar', 'Compounding', 'Medicines', 'mortar pestle compounding apothecary', '<path class="t" d="M4 11h16a8 7 0 0 1-16 0z"/><path d="M14.5 3.5 10 10.5M13 2.7l2.8 1.8M9 20.5h6"/>'),

    /* ───────── Wound care & protection ───────── */
    I('plaster', 'Plasters', 'First aid', 'plaster band-aid bandage adhesive', '<g transform="rotate(-45 12 12)"><rect class="t" x="2.5" y="7.5" width="19" height="9" rx="4.5"/><rect x="8.5" y="7.5" width="7" height="9"/><path d="M11 10.5h.01M13 10.5h.01M11 13.5h.01M13 13.5h.01"/></g>'),
    I('roll', 'Bandages', 'First aid', 'bandage roll crepe gauze', '<circle class="t" cx="11" cy="11" r="8"/><circle cx="11" cy="11" r="3"/><path d="M11 19h9.5"/>'),
    I('dressing', 'Dressings', 'First aid', 'dressing pad wound adhesive', '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><rect class="t" x="8" y="8" width="8" height="8" rx="1.5"/>'),
    I('swab', 'Swabs & cotton', 'First aid', 'cotton swab buds', '<g transform="rotate(-45 12 12)"><path d="M6 12h12"/><rect class="t" x="2.5" y="9.8" width="4.6" height="4.4" rx="2.2"/><rect class="t" x="16.9" y="9.8" width="4.6" height="4.4" rx="2.2"/></g>'),
    I('antiseptic', 'Antiseptics', 'First aid', 'antiseptic sanitizer pump disinfectant', '<path d="M9.5 3h5l1.5 1.7H9.5z"/><path d="M12 4.7V7"/><rect x="9.5" y="7" width="5" height="2" rx=".8"/><path class="t" d="M8 9h8v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z"/><path d="M12 12.4c-1 1.3-1.6 2-1.6 2.8a1.6 1.6 0 0 0 3.2 0c0-.8-.6-1.5-1.6-2.8z"/>'),
    I('kit', 'First-aid kits', 'First aid', 'first aid kit emergency box', '<rect class="t" x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M12 10.5v6M9 13.5h6"/>'),
    I('mask', 'Masks', 'First aid', 'mask face ppe respirator', '<path class="t" d="M4.5 7.5c5-2 10-2 15 0v5.5c0 3-3.5 5.5-7.5 5.5S4.5 16 4.5 13z"/><path d="M7 11h10M7.5 14h9M4.5 9.5h-2v3h2M19.5 9.5h2v3h-2"/>'),
    I('shield', 'Protection', 'First aid', 'shield protection ppe infection control gloves', '<path class="t" d="M12 3l7.5 2.8v5.7c0 4.6-3.1 8-7.5 9.5-4.4-1.5-7.5-4.9-7.5-9.5V5.8z"/><path d="M12 8.5v6M9 11.5h6"/>'),

    /* ───────── Devices & diagnostics ───────── */
    I('thermometer', 'Thermometers', 'Devices', 'thermometer fever temperature', '<path class="t" d="M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z"/><circle cx="12" cy="17" r="1.5" fill="currentColor" stroke="none"/><path d="M12 15.5V8M16.5 6.5h2M16.5 9.5h2"/>'),
    I('stethoscope', 'Stethoscopes', 'Devices', 'stethoscope doctor listen', '<path d="M4.5 3.5h3M13.5 3.5h3M6 3.5v5a4.5 4.5 0 0 0 9 0v-5M10.5 13v3a4.5 4.5 0 0 0 9 0v-3.3"/><circle class="t" cx="19.5" cy="10.5" r="2.2"/>'),
    I('bpmonitor', 'BP monitors', 'Devices', 'blood pressure monitor gauge cuff', '<circle class="t" cx="12" cy="10" r="7"/><path d="M12 10l3-3M7.5 7.5l.8.8M12 4.3v1M16.5 7.5l-.8.8M12 17v2a2 2 0 0 0 2 2h2"/><rect x="16" y="19.5" width="5" height="3" rx="1.5"/>'),
    I('glucometer', 'Glucose meters', 'Devices', 'glucose meter diabetes blood sugar test strips', '<rect class="t" x="6" y="2.5" width="12" height="19" rx="3"/><rect x="8.5" y="5.5" width="7" height="5" rx="1"/><path d="M12 13c-1.2 1.6-1.9 2.4-1.9 3.3a1.9 1.9 0 0 0 3.8 0c0-.9-.7-1.7-1.9-3.3z"/>'),
    I('testtube', 'Test kits', 'Devices', 'test tube lab kit rapid test', '<g transform="rotate(35 12 12)"><path d="M9 3h6M10 3v13a2 2 0 0 0 4 0V3"/><path class="t n" d="M10 11h4v5a2 2 0 0 1-4 0z"/></g><circle cx="17" cy="17" r=".8"/><circle cx="19.5" cy="14" r=".6"/>'),
    I('flask', 'Lab & reagents', 'Devices', 'flask lab reagent chemistry', '<path class="t" d="M10.5 3v6L5 19a1.5 1.5 0 0 0 1.3 2.2h11.4A1.5 1.5 0 0 0 19 19l-5.5-10V3"/><path d="M9 3h6M7.8 15h8.4"/>'),
    I('oxygen', 'Oxygen & nebulisers', 'Devices', 'oxygen cylinder nebuliser nebulizer respiratory', '<rect class="t" x="8" y="6.5" width="8" height="14.5" rx="2.5"/><path d="M10.5 6.5V4.5h3v2M9 4.5h6M12 2.5v2M8 11h8"/>'),
    I('wheelchair', 'Mobility aids', 'Devices', 'wheelchair crutch walking mobility', '<circle cx="9" cy="16" r="4.8"/><path d="M8.5 4v7.5h6l2.3 5h3M8.5 8.5h4"/>'),

    /* ───────── Body systems ───────── */
    I('heart', 'Heart & BP', 'Body systems', 'heart cardiac blood pressure hypertension cardiovascular', '<path class="t" d="M12 20.5S3.5 15.5 3.5 9.2A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.4c0 6.3-8.5 11.3-8.5 11.3z"/><path d="M6.5 11.5h3l1.5-3 2.5 6 1.5-3h2.5"/>'),
    I('lungs', 'Respiratory', 'Body systems', 'lungs respiratory chest asthma cough tb', '<path d="M12 3v7M12 10l-3 3M12 10l3 3"/><path class="t" d="M9.5 9.5C7 9 4 13.5 4 17.5c0 2 1 3 2.5 3s3-1.5 3-3.5z"/><path class="t" d="M14.5 9.5c2.5-.5 5.5 4 5.5 8 0 2-1 3-2.5 3s-3-1.5-3-3.5z"/>'),
    I('stomach', 'Digestive', 'Body systems', 'stomach digestive gastro antacid ulcer', '<path class="t" d="M8 3v5.5c0 1-4 2.5-4 7A5.5 5.5 0 0 0 9.5 21c5 0 9.5-2 9.5-6.5 0-2.8-2-4.2-4.5-4.5-1.8-.2-2.5-1-2.5-2.5V8"/><path d="M8 3h2.5M17 14.5h3.5"/>'),
    I('brain', 'Neuro & mind', 'Body systems', 'brain neuro mind headache epilepsy mental', '<path class="t" d="M12 6.5a2 2 0 0 0-2.5-2A3 3 0 0 0 6.5 7 3 3 0 0 0 5 12a3 3 0 0 0 1.5 4.5A3 3 0 0 0 9.5 20 2.5 2.5 0 0 0 12 18z"/><path class="t" d="M12 6.5a2 2 0 0 1 2.5-2A3 3 0 0 1 17.5 7 3 3 0 0 1 19 12a3 3 0 0 1-1.5 4.5A3 3 0 0 1 14.5 20 2.5 2.5 0 0 1 12 18z"/><path d="M9 9.5c1 0 2 .6 3 .6M15 9.5c-1 0-2 .6-3 .6M9.5 14.5c1 0 1.5-.5 2.5-.5M14.5 14.5c-1 0-1.5-.5-2.5-.5"/>'),
    I('bone', 'Bones & joints', 'Body systems', 'bone joint orthopaedic arthritis calcium', '<g transform="rotate(-45 12 12)"><path class="t" d="M7.5 8.5H16.5M7.5 15.5H16.5"/><path d="M7.5 8.5H16.5M7.5 15.5H16.5"/><path class="t" d="M7.5 8.5a2.5 2.5 0 1 0-3.3-3.6 2.5 2.5 0 0 0-1.7 4.2 2.5 2.5 0 0 0 0 5.8 2.5 2.5 0 0 0 1.7 4.2 2.5 2.5 0 0 0 3.3-3.6"/><path class="t" d="M16.5 8.5a2.5 2.5 0 1 1 3.3-3.6 2.5 2.5 0 0 1 1.7 4.2 2.5 2.5 0 0 1 0 5.8 2.5 2.5 0 0 1-1.7 4.2 2.5 2.5 0 0 1-3.3-3.6"/></g>'),
    I('eye', 'Eye care', 'Body systems', 'eye ophthalmic vision drops', '<path d="M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12z"/><circle class="t" cx="12" cy="12" r="3.2"/><path d="M11 11a1.5 1.5 0 0 1 1.5-.8"/>'),
    I('ear', 'Ear care', 'Body systems', 'ear ent hearing otic', '<path class="t" d="M7 9.5a5 5 0 0 1 10 0c0 2.4-1.5 3.3-2.4 4.4-.9 1.1-.9 2-1.6 3.2A2.9 2.9 0 0 1 8 16"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1-1 1.4-1.6 2"/>'),
    I('tooth', 'Dental', 'Body systems', 'tooth dental oral mouth', '<path class="t" d="M7.5 3.5C5.2 3.5 3.8 5.4 4 7.7c.2 2 1 3.2 1.6 5.3.6 2.2.7 7.5 2.4 7.5 1.5 0 1.3-4 2.5-4h3c1.2 0 1 4 2.5 4 1.7 0 1.8-5.3 2.4-7.5.6-2.1 1.4-3.3 1.6-5.3.2-2.3-1.2-4.2-3.5-4.2-1.5 0-2.3.6-3 .6h-3c-.7 0-1.5-.6-3-.6z"/>'),
    I('skin', 'Skin care', 'Body systems', 'skin dermatology rash fungal eczema', '<circle class="t" cx="12" cy="12" r="8.5"/><circle cx="9" cy="9.5" r=".9" fill="currentColor" stroke="none"/><circle cx="14.5" cy="8.5" r=".9" fill="currentColor" stroke="none"/><circle cx="15.5" cy="13.5" r=".9" fill="currentColor" stroke="none"/><circle cx="10" cy="14.5" r=".9" fill="currentColor" stroke="none"/><circle cx="12.5" cy="11.5" r=".9" fill="currentColor" stroke="none"/>'),
    I('kidney', 'Renal & urinary', 'Body systems', 'kidney renal urinary uti', '<path class="t" d="M14.5 4C9 3 5 7 5 12s3 8.5 7.5 8c3-.300 3.5-3 1.5-4.5-1.5-1.2-1-2.5.3-3.2 1.6-.9 2.2-2.6 2.2-4.3 0-2-1-3.5-2-4z"/><path d="M19 8.5v8"/>'),
    I('blood', 'Blood & iron', 'Body systems', 'blood haematinic iron anaemia drop', '<path class="t" d="M12 3C8.5 8 5.5 11 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 11 15.5 8 12 3z"/><path d="M12 12.5v5M9.5 15h5"/>'),
    I('venus', "Women's health", 'Body systems', 'women female maternal pregnancy gynae', '<circle class="t" cx="12" cy="8.5" r="5"/><path d="M12 13.5V21M8.8 17.5h6.4"/>'),
    I('ring', 'Family planning', 'Body systems', 'contraceptive family planning pill pack birth control', '<circle class="t" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="5.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.8" cy="8.3" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.9" cy="13.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.6" cy="17.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="9.4" cy="17.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="6.1" cy="13.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="7.2" cy="8.3" r="1.1" fill="currentColor" stroke="none"/>'),

    /* ───────── Conditions & therapy ───────── */
    I('mosquito', 'Antimalarials', 'Conditions', 'malaria mosquito antimalarial fever', '<circle cx="12" cy="6.8" r="1.3"/><circle class="t" cx="12" cy="10.5" r="2"/><ellipse class="t" cx="12" cy="16" rx="1.8" ry="3.5"/><path d="M12 5.5V2.8M10.2 9.5C7.5 8.5 5 9.8 4 6.8c3-.9 5.6.6 6.3 2.6zM13.8 9.5c2.7-1 5.2.3 6.2-2.7-3-.9-5.6.6-6.3 2.6zM10.2 11.5 5.5 13.5M10.2 13.2 6 17M13.8 11.5l4.7 2M13.8 13.2l4.2 3.8"/>'),
    I('ribbon', 'HIV & ARVs', 'Conditions', 'hiv arv antiretroviral aids ribbon', '<path class="t" d="M12 3a4.2 4.2 0 0 0-4.2 4.5c0 2.5 1.8 4.2 4.2 6.5 2.4-2.3 4.2-4 4.2-6.5A4.2 4.2 0 0 0 12 3z"/><path d="M12 14l-3.5 7M12 14l3.5 7"/>'),
    I('bacteria', 'Antibiotics', 'Conditions', 'antibiotic bacteria infection antibacterial', '<g transform="rotate(-20 12 12)"><rect class="t" x="4" y="8.5" width="16" height="7" rx="3.5"/><path d="M20 12h2M8 8.5v-2M12 8.5v-2.5M16 8.5v-2M8 15.5v2M12 15.5v2.5M16 15.5v2"/><circle cx="9" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="14" cy="12" r=".9" fill="currentColor" stroke="none"/></g>'),
    I('virus', 'Antivirals', 'Conditions', 'antiviral virus flu covid herpes', '<circle class="t" cx="12" cy="12" r="5"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3M6 6l2.1 2.1M15.9 15.9 18 18M18 6l-2.1 2.1M8.1 15.9 6 18"/>'),
    I('tissue', 'Cold & flu', 'Conditions', 'cold flu tissue sneeze catarrh', '<path class="t" d="M4 12h16v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M8 12c0-4 2-6.5 3-8 1 1.5 1.5 3 2.5 3.5 1 .5 2 .5 2.5 4.5"/>'),
    I('bolt', 'Pain relief', 'Conditions', 'pain analgesic painkiller nsaid ibuprofen', '<path class="t" d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>'),
    I('flower', 'Allergy', 'Conditions', 'allergy antihistamine hay fever pollen', '<circle class="t" cx="12" cy="7" r="3"/><circle class="t" cx="16.8" cy="10.5" r="3"/><circle class="t" cx="14.9" cy="16" r="3"/><circle class="t" cx="9.1" cy="16" r="3"/><circle class="t" cx="7.2" cy="10.5" r="3"/><circle cx="12" cy="12.3" r="1.8"/>'),
    I('moon', 'Sleep & calm', 'Conditions', 'sleep insomnia sedative anxiety calm', '<path class="t" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/><path d="M17 3.5v3M15.5 5h3"/>'),

    /* ───────── Care & wellness ───────── */
    I('baby', 'Baby care', 'Care & wellness', 'baby infant bottle nursing', '<path d="M12 2c1.5 0 2 1.2 2 2.5H10C10 3.2 10.5 2 12 2z"/><path d="M8.5 4.5h7v3h-7z"/><path class="t" d="M9 7.5h6l1 1.5V19a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9z"/><path d="M12.5 12h2.5M12.5 15h2.5M12.5 18h2.5"/>'),
    I('tin', 'Nutrition', 'Care & wellness', 'nutrition formula milk supplement powder tin', '<rect class="t" x="6" y="5" width="12" height="16" rx="2"/><path d="M6 8.5h12M6 17.5h12M10 14c0-2 1.5-3 4-3 0 2.5-1.5 4-4 3z"/>'),
    I('citrus', 'Vitamins', 'Care & wellness', 'vitamin supplement citrus multivitamin', '<circle class="t" cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.8"/><path d="M12 6.2v11.6M6.2 12h11.6M7.9 7.9l8.2 8.2M16.1 7.9l-8.2 8.2"/>'),
    I('leaf', 'Herbal', 'Care & wellness', 'herbal natural leaf traditional', '<path class="t" d="M4.5 19.5C3.5 11 8.5 4 20 4.5c.3 11-5 16.5-13 15"/><path d="M4.5 19.5c3-4.5 6.5-7.5 10.5-9.5"/>'),
    I('soap', 'Personal care', 'Care & wellness', 'soap hygiene personal care toiletries', '<rect class="t" x="3.5" y="10" width="13" height="9" rx="3"/><circle cx="17.5" cy="6.5" r="2.5"/><circle cx="11.5" cy="5.5" r="1.5"/><circle cx="20" cy="12.5" r="1.3"/>'),
    I('paw', 'Veterinary', 'Care & wellness', 'veterinary animal pet paw vet', '<path class="t" d="M12 12.5c-3 0-5 2.5-5 4.5 0 1.8 1.5 2.5 3 2.2 1-.2 1.4-.5 2-.5s1 .3 2 .5c1.5.3 3-.4 3-2.2 0-2-2-4.5-5-4.5z"/><ellipse cx="5.8" cy="10.2" rx="1.7" ry="2.3" transform="rotate(-20 5.8 10.2)"/><ellipse cx="9.7" cy="6" rx="1.7" ry="2.4"/><ellipse cx="14.3" cy="6" rx="1.7" ry="2.4"/><ellipse cx="18.2" cy="10.2" rx="1.7" ry="2.3" transform="rotate(20 18.2 10.2)"/>'),
    I('rx', 'Prescription only', 'Care & wellness', 'prescription rx clipboard controlled', '<rect class="t" x="5" y="4.5" width="14" height="17" rx="2.5"/><path d="M9 4.5v-1a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M12 10v5M9.5 12.5h5M8.5 18h7"/>'),
    I('cross', 'General medicine', 'Care & wellness', 'general medicine cross pharmacy otc', '<path class="t" d="M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z"/>'),
  ];
  const groups = [];
  list.forEach((i) => { if (groups.indexOf(i.group) < 0) groups.push(i.group); });
  const byId = {};
  list.forEach((i) => { byId[i.id] = i; });
  const FALLBACK = 'cross';

  function svg(id, cls) {
    const ic = byId[id] || byId[FALLBACK];
    return '<svg class="mi' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ic.body + '</svg>';
  }
  const TONES = ['cobalt', 'coral', 'mint', 'amber', 'violet', 'teal', 'rose', 'slate'];
  root.MedIcons = { list: list, groups: groups, byId: byId, svg: svg, TONES: TONES, label: (id) => (byId[id] || byId[FALLBACK]).label };
})(typeof window !== 'undefined' ? window : globalThis);
