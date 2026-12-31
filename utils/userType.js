import { district_master, roleModel, State_Master } from "../models/index.js";
import { getActor, isValidDate } from "./helper.js";
import { ADMIN_ROLES } from "./permission.js";

/**
 * User types of the User Master. A role's type comes from its role code (role_master.rolename);
 * older roles without a code fall back to the role name.
 */
export const USER_TYPES = {
    MANUFACTURER: 'MANUFACTURER',
    STAFF: 'STAFF',
    DEALER: 'DEALER',
    RESELLER: 'RESELLER',
    CUSTOMER: 'CUSTOMER',
    INSTALLER: 'INSTALLER',
};

const ALIASES = { MANUFACTURE: 'MANUFACTURER', DEALERRESELLER: 'DEALER', DISTRIBUTOR: 'DEALER', DISTRIBUTER: 'DEALER' };

/** Which user types each creator can add. Admin is handled separately; see hasOwnTeam for a dealer / reseller with every role. */
const CHILD_TYPES = {
    MANUFACTURER: ['STAFF', 'DEALER', 'RESELLER', 'CUSTOMER', 'INSTALLER'],
    DEALER: ['CUSTOMER'],
    RESELLER: ['CUSTOMER'],
    STAFF: [],
    CUSTOMER: [],
    INSTALLER: [],
};
const ADMIN_CHILD_TYPES = ['MANUFACTURER'];
const LEGACY_USER_ROLE = 'User';

const isAdminRole = (role) => ADMIN_ROLES.includes(String(role?.name ?? '').trim().toLowerCase());

const toType = (text) => {
    const key = String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '');
    return USER_TYPES[ALIASES[key] ?? key] ?? null;
};

/**
 * Type of a role, or null for admin roles and old roles without a code.
 * A role type the company made up itself (Technician, Driver, ...) works like Staff: the person form,
 * the staff dashboard and no right to create users.
 */
export const roleTypeOf = (role) => {
    // An admin role stays admin whatever code it carries, so it can never be handed out as e.g. Staff.
    if (!role || isAdminRole(role)) return null;
    const code = String(role.rolename ?? '').trim();
    if (ADMIN_ROLES.includes(code.toLowerCase())) return null; // "Admin" cannot be a made-up role type
    return toType(code) ?? toType(role.name) ?? (code ? USER_TYPES.STAFF : null);
};

/** Internal = the manufacturer's own team; external = the people it sells to. */
export const USER_CATEGORIES = ['INTERNAL', 'EXTERNAL'];
const TYPE_CATEGORY = {
    STAFF: 'INTERNAL', INSTALLER: 'INTERNAL',
    DEALER: 'EXTERNAL', RESELLER: 'EXTERNAL', CUSTOMER: 'EXTERNAL',
};

/** Category chosen in Role Master, else the usual one of a known role type, else null. Only filters the user form; gives no rights. */
export const roleCategoryOf = (role) => role?.user_category ?? TYPE_CATEGORY[toType(role?.rolename)] ?? null;

/** Only a Manufacturer sees and buys module subscriptions. */
export const canSubscribe = (role) => roleTypeOf(role) === USER_TYPES.MANUFACTURER;

/** The role type Staff itself, not Accountant, Technician or another internal role. */
export const isInternalStaffRole = (role) =>
    toType(role?.rolename) === USER_TYPES.STAFF && roleCategoryOf(role) === 'INTERNAL';

/** The internal Technician role, which does the fitment work. */
export const isTechnicianRole = (role) =>
    String(role?.rolename ?? '').trim().toUpperCase() === 'TECHNICIAN' && roleCategoryOf(role) === 'INTERNAL';

/** Resellers and customers: the people a Manufacturer sells to. */
export const isExternalRole = (role) => roleCategoryOf(role) === 'EXTERNAL';

/** Ids of the company's roles that pass the test, for a role_id filter on user_master. */
export const roleIdsWhere = async (companyId, test) => {
    const roles = await roleModel.findAll({
        where: { company_id: companyId, is_deleted: false },
        attributes: ['id', 'name', 'rolename', 'user_category'], raw: true,
    });
    return roles.filter(test).map((role) => role.id);
};

/** Id of the active Manufacturer, Dealer or Reseller that created this user, else the user's own id. */
const employerIdOf = async (user) => {
    if (!user.parentId) return user.id;
    const parent = (await getActor(user.parentId))?.user;
    const sameCompany = String(parent?.company_id).toLowerCase() === String(user.company_id).toLowerCase();
    return parent && sameCompany && isWalletSeller(parent.role) ? parent.id : user.id;
};

/**
 * The user this user does stock, vehicle and driver work for: internal Staff works for the firm that created it,
 * everyone else for themselves. `user` needs id, parentId, company_id and role.
 */
export const getOwnerId = async (user) => (isInternalStaffRole(user.role) ? employerIdOf(user) : user.id);

/** The same for fitment work, which only the Technician does for the firm that created it. */
export const getFitmentOwnerId = async (user) => (isTechnicianRole(user.role) ? employerIdOf(user) : user.id);

/** Dealer, Distributor and Reseller: firms that have their own customers. */
export const isResellerRole = (role) => [USER_TYPES.DEALER, USER_TYPES.RESELLER].includes(roleTypeOf(role));

/**
 * is_subchild_create of a dealer / reseller: false = creates only customers, true = every role a Manufacturer can create.
 * For every other user it means: may create users at all.
 */
export const hasOwnTeam = (user) => canSubscribe(user.role) || (isResellerRole(user.role) && !!user.is_subchild_create);

/** Has the Create User button. A dealer / reseller can always create at least customers. */
export const canCreateUsers = (user) => isResellerRole(user.role) || !!user.is_subchild_create;

/** Who has the Module Access page: a Manufacturer for their users, a dealer / distributor / reseller for their customers. */
export const canGiveModules = (role) => canSubscribe(role) || isResellerRole(role);

/**
 * Role in the Account section (points, UPI, device requests), or null when the role has none.
 * The chain starts at the Manufacturer: Admin is not part of it, and Staff and Installer neither buy nor sell.
 */
export const getWalletRole = (role) => {
    const type = roleTypeOf(role);
    return [USER_TYPES.MANUFACTURER, USER_TYPES.DEALER, USER_TYPES.RESELLER, USER_TYPES.CUSTOMER].includes(type) ? type : null;
};

/** Makes device plans for the level below and collects its UPI payments: Manufacturer, Dealer and Reseller. */
export const isWalletSeller = (role) => !['CUSTOMER', null].includes(getWalletRole(role));

/** Buys points and devices from the level above: Dealer, Reseller and Customer. */
export const isWalletBuyer = (role) => !['MANUFACTURER', null].includes(getWalletRole(role));

/** Types this actor can create; null = role has no known type (old "User role only" rule applies). */
export const allowedTypesFor = (actor) => {
    if (actor.isAdmin) return ADMIN_CHILD_TYPES;
    if (hasOwnTeam(actor.user)) return CHILD_TYPES.MANUFACTURER;
    const type = roleTypeOf(actor.user.role);
    return type ? CHILD_TYPES[type] : null;
};

export const canAssignRole = (actor, role) => {
    if (isAdminRole(role)) return false;
    const type = roleTypeOf(role);
    const allowed = allowedTypesFor(actor);
    if (allowed) return allowed.includes(type);
    return !type && role.name === LEGACY_USER_ROLE;
};

/** Admin manages every role; others only the roles of their own company that they can give to a user. */
export const seesAllRoles = (actor) => actor.isAdmin || isAdminRole(actor.user.role);
export const canManageRole = (actor, role) =>
    seesAllRoles(actor)
    || (String(role.company_id).toLowerCase() === String(actor.user.company_id).toLowerCase() && canAssignRole(actor, role));

/** False for types that can never have sub-users; true for every other type and for untyped roles. */
export const canHaveSubUsers = (type) => !type || CHILD_TYPES[type].length > 0;

/** Profile (user_profile) fields per type: true = required, false = optional, missing = not used. */
const PERSONAL = { aadhaar_no: false, date_of_birth: false, gender: false, father_name: false, alternate_mobile: false };
const BUSINESS = { org_name: true, address: true, pk_state_id: true, pk_city_id: true, pin_code: true, ...PERSONAL };
const INDIVIDUAL = { pan_no: false, address: false, pk_state_id: false, pk_city_id: false, pin_code: false, ...PERSONAL };
const PROFILE_FIELDS = {
    MANUFACTURER: { ...BUSINESS, gst_no: true, pan_no: true, logo: false },
    DEALER: { ...BUSINESS, gst_no: false, pan_no: false },
    RESELLER: { ...BUSINESS, gst_no: false, pan_no: false },
    CUSTOMER: INDIVIDUAL,
    STAFF: INDIVIDUAL,
    INSTALLER: INDIVIDUAL,
};
const GENDERS = ['Male', 'Female', 'Other'];

const LABELS = {
    org_name: 'Name', gst_no: 'GST number', pan_no: 'PAN number', address: 'Address',
    pk_state_id: 'State', pk_city_id: 'City', pin_code: 'Pincode',
    aadhaar_no: 'Aadhaar number', date_of_birth: 'Date of birth', gender: 'Gender',
    father_name: 'Father / spouse name', alternate_mobile: 'Alternate mobile number',
};
const MAX_LENGTH = { org_name: 255, address: 500, father_name: 150, alternate_mobile: 20 };
const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export const isValidMobile = (v) => /^(\+?91)?[6-9]\d{9}$/.test(String(v ?? '').replace(/[\s-]/g, ''));

/** Decodes a base64 logo; the type is taken from the file bytes, not from the name or data URL. */
const readLogo = (logo) => {
    if (typeof logo !== 'string') return { error: 'Company logo is not valid' };
    const buffer = Buffer.from(logo.replace(/^data:[^;]+;base64,/, ''), 'base64');
    if (buffer.length > MAX_LOGO_BYTES) return { error: 'Company logo must be 2 MB or smaller' };
    if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { buffer, ext: '.png' };
    if (buffer.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return { buffer, ext: '.jpg' };
    return { error: 'Company logo must be a PNG or JPG image' };
};

/** Text and number fields a type has in user_profile. */
export const profileKeys = (type) => Object.keys(PROFILE_FIELDS[type] ?? {}).filter((key) => key !== 'logo');

/**
 * Validates the profile part of the user form for a type.
 * Returns { error } or { values, logo }; values is null when the type has no profile fields.
 * `only` limits it to these fields; the others are neither checked nor returned.
 */
export const readProfile = async (type, body, only = null) => {
    const fields = PROFILE_FIELDS[type];
    if (!fields) return { values: null, logo: null };

    const input = body && typeof body === 'object' ? body : {};
    const values = {};
    for (const [key, required] of Object.entries(fields)) {
        if (key === 'logo' || (only && !only.includes(key))) continue;
        const text = String(input[key] ?? '').trim();
        if (!text) {
            if (required) return { error: `${LABELS[key]} is required` };
            values[key] = null;
            continue;
        }
        if (MAX_LENGTH[key] && text.length > MAX_LENGTH[key]) {
            return { error: `${LABELS[key]} must be at most ${MAX_LENGTH[key]} characters` };
        }
        values[key] = text;
    }

    if (values.gst_no) {
        values.gst_no = values.gst_no.toUpperCase();
        if (!GST_RE.test(values.gst_no)) return { error: 'Enter a valid 15-character GST number' };
    }
    if (values.pan_no) {
        values.pan_no = values.pan_no.toUpperCase();
        if (!PAN_RE.test(values.pan_no)) return { error: 'Enter a valid 10-character PAN number' };
    }
    if (values.gst_no && values.pan_no && values.gst_no.slice(2, 12) !== values.pan_no) {
        return { error: 'PAN number does not match the GST number' };
    }
    if (values.pin_code && !/^[1-9]\d{5}$/.test(values.pin_code)) return { error: 'Enter a valid 6-digit pincode' };

    if (values.aadhaar_no) {
        values.aadhaar_no = values.aadhaar_no.replace(/[\s-]/g, '');
        if (!/^[2-9]\d{11}$/.test(values.aadhaar_no)) return { error: 'Enter a valid 12-digit Aadhaar number' };
    }
    if (values.date_of_birth) {
        const date = values.date_of_birth;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValidDate(date) || date < '1900-01-01' || new Date(date) > new Date()) {
            return { error: 'Enter a valid date of birth' };
        }
    }
    if (values.gender && !GENDERS.includes(values.gender)) return { error: 'Gender is not valid' };
    if (values.alternate_mobile && !isValidMobile(values.alternate_mobile)) {
        return { error: 'Enter a valid 10-digit alternate mobile number' };
    }

    for (const key of ['pk_state_id', 'pk_city_id']) {
        if (values[key] === null) continue;
        values[key] = Number(values[key]);
        if (!Number.isSafeInteger(values[key]) || values[key] <= 0) return { error: `${LABELS[key]} is not valid` };
    }
    if (values.pk_state_id) {
        const state = await State_Master.findOne({ where: { StateId: values.pk_state_id, IsDeleted: 0 }, attributes: ['StateId'] });
        if (!state) return { error: 'State not found' };
    }
    if (values.pk_city_id) {
        const city = await district_master.findOne({
            where: { district_id: values.pk_city_id, pk_state_id: values.pk_state_id ?? 0, status_id: 1 },
            attributes: ['district_id'],
        });
        if (!city) return { error: 'City does not belong to the selected state' };
    }

    let logo = null;
    if (!only && 'logo' in fields && input.logo) {
        logo = readLogo(input.logo);
        if (logo.error) return { error: logo.error };
    }
    return { values, logo };
};
