var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../../client/node_modules/zod/v3/helpers/util.cjs
var require_util = __commonJS({
  "../../client/node_modules/zod/v3/helpers/util.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getParsedType = exports.ZodParsedType = exports.objectUtil = exports.util = void 0;
    var util;
    (function(util2) {
      util2.assertEqual = (_) => {
      };
      function assertIs(_arg) {
      }
      util2.assertIs = assertIs;
      function assertNever(_x) {
        throw new Error();
      }
      util2.assertNever = assertNever;
      util2.arrayToEnum = (items) => {
        const obj = {};
        for (const item of items) {
          obj[item] = item;
        }
        return obj;
      };
      util2.getValidEnumValues = (obj) => {
        const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
        const filtered = {};
        for (const k of validKeys) {
          filtered[k] = obj[k];
        }
        return util2.objectValues(filtered);
      };
      util2.objectValues = (obj) => {
        return util2.objectKeys(obj).map(function(e) {
          return obj[e];
        });
      };
      util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
        const keys = [];
        for (const key in object) {
          if (Object.prototype.hasOwnProperty.call(object, key)) {
            keys.push(key);
          }
        }
        return keys;
      };
      util2.find = (arr, checker) => {
        for (const item of arr) {
          if (checker(item))
            return item;
        }
        return void 0;
      };
      util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
      function joinValues(array, separator = " | ") {
        return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
      }
      util2.joinValues = joinValues;
      util2.jsonStringifyReplacer = (_, value) => {
        if (typeof value === "bigint") {
          return value.toString();
        }
        return value;
      };
    })(util || (exports.util = util = {}));
    var objectUtil;
    (function(objectUtil2) {
      objectUtil2.mergeShapes = (first, second) => {
        return {
          ...first,
          ...second
          // second overwrites first
        };
      };
    })(objectUtil || (exports.objectUtil = objectUtil = {}));
    exports.ZodParsedType = util.arrayToEnum([
      "string",
      "nan",
      "number",
      "integer",
      "float",
      "boolean",
      "date",
      "bigint",
      "symbol",
      "function",
      "undefined",
      "null",
      "array",
      "object",
      "unknown",
      "promise",
      "void",
      "never",
      "map",
      "set"
    ]);
    var getParsedType = (data) => {
      const t = typeof data;
      switch (t) {
        case "undefined":
          return exports.ZodParsedType.undefined;
        case "string":
          return exports.ZodParsedType.string;
        case "number":
          return Number.isNaN(data) ? exports.ZodParsedType.nan : exports.ZodParsedType.number;
        case "boolean":
          return exports.ZodParsedType.boolean;
        case "function":
          return exports.ZodParsedType.function;
        case "bigint":
          return exports.ZodParsedType.bigint;
        case "symbol":
          return exports.ZodParsedType.symbol;
        case "object":
          if (Array.isArray(data)) {
            return exports.ZodParsedType.array;
          }
          if (data === null) {
            return exports.ZodParsedType.null;
          }
          if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
            return exports.ZodParsedType.promise;
          }
          if (typeof Map !== "undefined" && data instanceof Map) {
            return exports.ZodParsedType.map;
          }
          if (typeof Set !== "undefined" && data instanceof Set) {
            return exports.ZodParsedType.set;
          }
          if (typeof Date !== "undefined" && data instanceof Date) {
            return exports.ZodParsedType.date;
          }
          return exports.ZodParsedType.object;
        default:
          return exports.ZodParsedType.unknown;
      }
    };
    exports.getParsedType = getParsedType;
  }
});

// ../../client/node_modules/zod/v3/ZodError.cjs
var require_ZodError = __commonJS({
  "../../client/node_modules/zod/v3/ZodError.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.ZodError = exports.quotelessJson = exports.ZodIssueCode = void 0;
    var util_js_1 = require_util();
    exports.ZodIssueCode = util_js_1.util.arrayToEnum([
      "invalid_type",
      "invalid_literal",
      "custom",
      "invalid_union",
      "invalid_union_discriminator",
      "invalid_enum_value",
      "unrecognized_keys",
      "invalid_arguments",
      "invalid_return_type",
      "invalid_date",
      "invalid_string",
      "too_small",
      "too_big",
      "invalid_intersection_types",
      "not_multiple_of",
      "not_finite"
    ]);
    var quotelessJson = (obj) => {
      const json = JSON.stringify(obj, null, 2);
      return json.replace(/"([^"]+)":/g, "$1:");
    };
    exports.quotelessJson = quotelessJson;
    var ZodError = class _ZodError extends Error {
      get errors() {
        return this.issues;
      }
      constructor(issues) {
        super();
        this.issues = [];
        this.addIssue = (sub) => {
          this.issues = [...this.issues, sub];
        };
        this.addIssues = (subs = []) => {
          this.issues = [...this.issues, ...subs];
        };
        const actualProto = new.target.prototype;
        if (Object.setPrototypeOf) {
          Object.setPrototypeOf(this, actualProto);
        } else {
          this.__proto__ = actualProto;
        }
        this.name = "ZodError";
        this.issues = issues;
      }
      format(_mapper) {
        const mapper = _mapper || function(issue) {
          return issue.message;
        };
        const fieldErrors = { _errors: [] };
        const processError = (error) => {
          for (const issue of error.issues) {
            if (issue.code === "invalid_union") {
              issue.unionErrors.map(processError);
            } else if (issue.code === "invalid_return_type") {
              processError(issue.returnTypeError);
            } else if (issue.code === "invalid_arguments") {
              processError(issue.argumentsError);
            } else if (issue.path.length === 0) {
              fieldErrors._errors.push(mapper(issue));
            } else {
              let curr = fieldErrors;
              let i = 0;
              while (i < issue.path.length) {
                const el = issue.path[i];
                const terminal = i === issue.path.length - 1;
                if (!terminal) {
                  curr[el] = curr[el] || { _errors: [] };
                } else {
                  curr[el] = curr[el] || { _errors: [] };
                  curr[el]._errors.push(mapper(issue));
                }
                curr = curr[el];
                i++;
              }
            }
          }
        };
        processError(this);
        return fieldErrors;
      }
      static assert(value) {
        if (!(value instanceof _ZodError)) {
          throw new Error(`Not a ZodError: ${value}`);
        }
      }
      toString() {
        return this.message;
      }
      get message() {
        return JSON.stringify(this.issues, util_js_1.util.jsonStringifyReplacer, 2);
      }
      get isEmpty() {
        return this.issues.length === 0;
      }
      flatten(mapper = (issue) => issue.message) {
        const fieldErrors = {};
        const formErrors = [];
        for (const sub of this.issues) {
          if (sub.path.length > 0) {
            const firstEl = sub.path[0];
            fieldErrors[firstEl] = fieldErrors[firstEl] || [];
            fieldErrors[firstEl].push(mapper(sub));
          } else {
            formErrors.push(mapper(sub));
          }
        }
        return { formErrors, fieldErrors };
      }
      get formErrors() {
        return this.flatten();
      }
    };
    exports.ZodError = ZodError;
    ZodError.create = (issues) => {
      const error = new ZodError(issues);
      return error;
    };
  }
});

// ../../client/node_modules/zod/v3/locales/en.cjs
var require_en = __commonJS({
  "../../client/node_modules/zod/v3/locales/en.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    var ZodError_js_1 = require_ZodError();
    var util_js_1 = require_util();
    var errorMap = (issue, _ctx) => {
      let message;
      switch (issue.code) {
        case ZodError_js_1.ZodIssueCode.invalid_type:
          if (issue.received === util_js_1.ZodParsedType.undefined) {
            message = "Required";
          } else {
            message = `Expected ${issue.expected}, received ${issue.received}`;
          }
          break;
        case ZodError_js_1.ZodIssueCode.invalid_literal:
          message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util_js_1.util.jsonStringifyReplacer)}`;
          break;
        case ZodError_js_1.ZodIssueCode.unrecognized_keys:
          message = `Unrecognized key(s) in object: ${util_js_1.util.joinValues(issue.keys, ", ")}`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_union:
          message = `Invalid input`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_union_discriminator:
          message = `Invalid discriminator value. Expected ${util_js_1.util.joinValues(issue.options)}`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_enum_value:
          message = `Invalid enum value. Expected ${util_js_1.util.joinValues(issue.options)}, received '${issue.received}'`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_arguments:
          message = `Invalid function arguments`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_return_type:
          message = `Invalid function return type`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_date:
          message = `Invalid date`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_string:
          if (typeof issue.validation === "object") {
            if ("includes" in issue.validation) {
              message = `Invalid input: must include "${issue.validation.includes}"`;
              if (typeof issue.validation.position === "number") {
                message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
              }
            } else if ("startsWith" in issue.validation) {
              message = `Invalid input: must start with "${issue.validation.startsWith}"`;
            } else if ("endsWith" in issue.validation) {
              message = `Invalid input: must end with "${issue.validation.endsWith}"`;
            } else {
              util_js_1.util.assertNever(issue.validation);
            }
          } else if (issue.validation !== "regex") {
            message = `Invalid ${issue.validation}`;
          } else {
            message = "Invalid";
          }
          break;
        case ZodError_js_1.ZodIssueCode.too_small:
          if (issue.type === "array")
            message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
          else if (issue.type === "string")
            message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
          else if (issue.type === "number")
            message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
          else if (issue.type === "bigint")
            message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
          else if (issue.type === "date")
            message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
          else
            message = "Invalid input";
          break;
        case ZodError_js_1.ZodIssueCode.too_big:
          if (issue.type === "array")
            message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
          else if (issue.type === "string")
            message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
          else if (issue.type === "number")
            message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
          else if (issue.type === "bigint")
            message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
          else if (issue.type === "date")
            message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
          else
            message = "Invalid input";
          break;
        case ZodError_js_1.ZodIssueCode.custom:
          message = `Invalid input`;
          break;
        case ZodError_js_1.ZodIssueCode.invalid_intersection_types:
          message = `Intersection results could not be merged`;
          break;
        case ZodError_js_1.ZodIssueCode.not_multiple_of:
          message = `Number must be a multiple of ${issue.multipleOf}`;
          break;
        case ZodError_js_1.ZodIssueCode.not_finite:
          message = "Number must be finite";
          break;
        default:
          message = _ctx.defaultError;
          util_js_1.util.assertNever(issue);
      }
      return { message };
    };
    exports.default = errorMap;
  }
});

// ../../client/node_modules/zod/v3/errors.cjs
var require_errors = __commonJS({
  "../../client/node_modules/zod/v3/errors.cjs"(exports) {
    "use strict";
    var __importDefault = exports && exports.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.defaultErrorMap = void 0;
    exports.setErrorMap = setErrorMap;
    exports.getErrorMap = getErrorMap;
    var en_js_1 = __importDefault(require_en());
    exports.defaultErrorMap = en_js_1.default;
    var overrideErrorMap = en_js_1.default;
    function setErrorMap(map) {
      overrideErrorMap = map;
    }
    function getErrorMap() {
      return overrideErrorMap;
    }
  }
});

// ../../client/node_modules/zod/v3/helpers/parseUtil.cjs
var require_parseUtil = __commonJS({
  "../../client/node_modules/zod/v3/helpers/parseUtil.cjs"(exports) {
    "use strict";
    var __importDefault = exports && exports.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.isAsync = exports.isValid = exports.isDirty = exports.isAborted = exports.OK = exports.DIRTY = exports.INVALID = exports.ParseStatus = exports.EMPTY_PATH = exports.makeIssue = void 0;
    exports.addIssueToContext = addIssueToContext;
    var errors_js_1 = require_errors();
    var en_js_1 = __importDefault(require_en());
    var makeIssue = (params) => {
      const { data, path: path2, errorMaps, issueData } = params;
      const fullPath = [...path2, ...issueData.path || []];
      const fullIssue = {
        ...issueData,
        path: fullPath
      };
      if (issueData.message !== void 0) {
        return {
          ...issueData,
          path: fullPath,
          message: issueData.message
        };
      }
      let errorMessage = "";
      const maps = errorMaps.filter((m) => !!m).slice().reverse();
      for (const map of maps) {
        errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
      }
      return {
        ...issueData,
        path: fullPath,
        message: errorMessage
      };
    };
    exports.makeIssue = makeIssue;
    exports.EMPTY_PATH = [];
    function addIssueToContext(ctx, issueData) {
      const overrideMap = (0, errors_js_1.getErrorMap)();
      const issue = (0, exports.makeIssue)({
        issueData,
        data: ctx.data,
        path: ctx.path,
        errorMaps: [
          ctx.common.contextualErrorMap,
          // contextual error map is first priority
          ctx.schemaErrorMap,
          // then schema-bound map if available
          overrideMap,
          // then global override map
          overrideMap === en_js_1.default ? void 0 : en_js_1.default
          // then global default map
        ].filter((x) => !!x)
      });
      ctx.common.issues.push(issue);
    }
    var ParseStatus = class _ParseStatus {
      constructor() {
        this.value = "valid";
      }
      dirty() {
        if (this.value === "valid")
          this.value = "dirty";
      }
      abort() {
        if (this.value !== "aborted")
          this.value = "aborted";
      }
      static mergeArray(status, results) {
        const arrayValue = [];
        for (const s of results) {
          if (s.status === "aborted")
            return exports.INVALID;
          if (s.status === "dirty")
            status.dirty();
          arrayValue.push(s.value);
        }
        return { status: status.value, value: arrayValue };
      }
      static async mergeObjectAsync(status, pairs) {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value
          });
        }
        return _ParseStatus.mergeObjectSync(status, syncPairs);
      }
      static mergeObjectSync(status, pairs) {
        const finalObject = {};
        for (const pair of pairs) {
          const { key, value } = pair;
          if (key.status === "aborted")
            return exports.INVALID;
          if (value.status === "aborted")
            return exports.INVALID;
          if (key.status === "dirty")
            status.dirty();
          if (value.status === "dirty")
            status.dirty();
          if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
            finalObject[key.value] = value.value;
          }
        }
        return { status: status.value, value: finalObject };
      }
    };
    exports.ParseStatus = ParseStatus;
    exports.INVALID = Object.freeze({
      status: "aborted"
    });
    var DIRTY = (value) => ({ status: "dirty", value });
    exports.DIRTY = DIRTY;
    var OK = (value) => ({ status: "valid", value });
    exports.OK = OK;
    var isAborted = (x) => x.status === "aborted";
    exports.isAborted = isAborted;
    var isDirty = (x) => x.status === "dirty";
    exports.isDirty = isDirty;
    var isValid = (x) => x.status === "valid";
    exports.isValid = isValid;
    var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;
    exports.isAsync = isAsync;
  }
});

// ../../client/node_modules/zod/v3/helpers/typeAliases.cjs
var require_typeAliases = __commonJS({
  "../../client/node_modules/zod/v3/helpers/typeAliases.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
  }
});

// ../../client/node_modules/zod/v3/helpers/errorUtil.cjs
var require_errorUtil = __commonJS({
  "../../client/node_modules/zod/v3/helpers/errorUtil.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.errorUtil = void 0;
    var errorUtil;
    (function(errorUtil2) {
      errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
      errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
    })(errorUtil || (exports.errorUtil = errorUtil = {}));
  }
});

// ../../client/node_modules/zod/v3/types.cjs
var require_types = __commonJS({
  "../../client/node_modules/zod/v3/types.cjs"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.discriminatedUnion = exports.date = exports.boolean = exports.bigint = exports.array = exports.any = exports.coerce = exports.ZodFirstPartyTypeKind = exports.late = exports.ZodSchema = exports.Schema = exports.ZodReadonly = exports.ZodPipeline = exports.ZodBranded = exports.BRAND = exports.ZodNaN = exports.ZodCatch = exports.ZodDefault = exports.ZodNullable = exports.ZodOptional = exports.ZodTransformer = exports.ZodEffects = exports.ZodPromise = exports.ZodNativeEnum = exports.ZodEnum = exports.ZodLiteral = exports.ZodLazy = exports.ZodFunction = exports.ZodSet = exports.ZodMap = exports.ZodRecord = exports.ZodTuple = exports.ZodIntersection = exports.ZodDiscriminatedUnion = exports.ZodUnion = exports.ZodObject = exports.ZodArray = exports.ZodVoid = exports.ZodNever = exports.ZodUnknown = exports.ZodAny = exports.ZodNull = exports.ZodUndefined = exports.ZodSymbol = exports.ZodDate = exports.ZodBoolean = exports.ZodBigInt = exports.ZodNumber = exports.ZodString = exports.ZodType = void 0;
    exports.NEVER = exports.void = exports.unknown = exports.union = exports.undefined = exports.tuple = exports.transformer = exports.symbol = exports.string = exports.strictObject = exports.set = exports.record = exports.promise = exports.preprocess = exports.pipeline = exports.ostring = exports.optional = exports.onumber = exports.oboolean = exports.object = exports.number = exports.nullable = exports.null = exports.never = exports.nativeEnum = exports.nan = exports.map = exports.literal = exports.lazy = exports.intersection = exports.instanceof = exports.function = exports.enum = exports.effect = void 0;
    exports.datetimeRegex = datetimeRegex;
    exports.custom = custom;
    var ZodError_js_1 = require_ZodError();
    var errors_js_1 = require_errors();
    var errorUtil_js_1 = require_errorUtil();
    var parseUtil_js_1 = require_parseUtil();
    var util_js_1 = require_util();
    var ParseInputLazyPath = class {
      constructor(parent, value, path2, key) {
        this._cachedPath = [];
        this.parent = parent;
        this.data = value;
        this._path = path2;
        this._key = key;
      }
      get path() {
        if (!this._cachedPath.length) {
          if (Array.isArray(this._key)) {
            this._cachedPath.push(...this._path, ...this._key);
          } else {
            this._cachedPath.push(...this._path, this._key);
          }
        }
        return this._cachedPath;
      }
    };
    var handleResult = (ctx, result) => {
      if ((0, parseUtil_js_1.isValid)(result)) {
        return { success: true, data: result.value };
      } else {
        if (!ctx.common.issues.length) {
          throw new Error("Validation failed but no issues detected.");
        }
        return {
          success: false,
          get error() {
            if (this._error)
              return this._error;
            const error = new ZodError_js_1.ZodError(ctx.common.issues);
            this._error = error;
            return this._error;
          }
        };
      }
    };
    function processCreateParams(params) {
      if (!params)
        return {};
      const { errorMap, invalid_type_error, required_error, description } = params;
      if (errorMap && (invalid_type_error || required_error)) {
        throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
      }
      if (errorMap)
        return { errorMap, description };
      const customMap = (iss, ctx) => {
        const { message } = params;
        if (iss.code === "invalid_enum_value") {
          return { message: message ?? ctx.defaultError };
        }
        if (typeof ctx.data === "undefined") {
          return { message: message ?? required_error ?? ctx.defaultError };
        }
        if (iss.code !== "invalid_type")
          return { message: ctx.defaultError };
        return { message: message ?? invalid_type_error ?? ctx.defaultError };
      };
      return { errorMap: customMap, description };
    }
    var ZodType = class {
      get description() {
        return this._def.description;
      }
      _getType(input) {
        return (0, util_js_1.getParsedType)(input.data);
      }
      _getOrReturnCtx(input, ctx) {
        return ctx || {
          common: input.parent.common,
          data: input.data,
          parsedType: (0, util_js_1.getParsedType)(input.data),
          schemaErrorMap: this._def.errorMap,
          path: input.path,
          parent: input.parent
        };
      }
      _processInputParams(input) {
        return {
          status: new parseUtil_js_1.ParseStatus(),
          ctx: {
            common: input.parent.common,
            data: input.data,
            parsedType: (0, util_js_1.getParsedType)(input.data),
            schemaErrorMap: this._def.errorMap,
            path: input.path,
            parent: input.parent
          }
        };
      }
      _parseSync(input) {
        const result = this._parse(input);
        if ((0, parseUtil_js_1.isAsync)(result)) {
          throw new Error("Synchronous parse encountered promise.");
        }
        return result;
      }
      _parseAsync(input) {
        const result = this._parse(input);
        return Promise.resolve(result);
      }
      parse(data, params) {
        const result = this.safeParse(data, params);
        if (result.success)
          return result.data;
        throw result.error;
      }
      safeParse(data, params) {
        const ctx = {
          common: {
            issues: [],
            async: params?.async ?? false,
            contextualErrorMap: params?.errorMap
          },
          path: params?.path || [],
          schemaErrorMap: this._def.errorMap,
          parent: null,
          data,
          parsedType: (0, util_js_1.getParsedType)(data)
        };
        const result = this._parseSync({ data, path: ctx.path, parent: ctx });
        return handleResult(ctx, result);
      }
      "~validate"(data) {
        const ctx = {
          common: {
            issues: [],
            async: !!this["~standard"].async
          },
          path: [],
          schemaErrorMap: this._def.errorMap,
          parent: null,
          data,
          parsedType: (0, util_js_1.getParsedType)(data)
        };
        if (!this["~standard"].async) {
          try {
            const result = this._parseSync({ data, path: [], parent: ctx });
            return (0, parseUtil_js_1.isValid)(result) ? {
              value: result.value
            } : {
              issues: ctx.common.issues
            };
          } catch (err) {
            if (err?.message?.toLowerCase()?.includes("encountered")) {
              this["~standard"].async = true;
            }
            ctx.common = {
              issues: [],
              async: true
            };
          }
        }
        return this._parseAsync({ data, path: [], parent: ctx }).then((result) => (0, parseUtil_js_1.isValid)(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        });
      }
      async parseAsync(data, params) {
        const result = await this.safeParseAsync(data, params);
        if (result.success)
          return result.data;
        throw result.error;
      }
      async safeParseAsync(data, params) {
        const ctx = {
          common: {
            issues: [],
            contextualErrorMap: params?.errorMap,
            async: true
          },
          path: params?.path || [],
          schemaErrorMap: this._def.errorMap,
          parent: null,
          data,
          parsedType: (0, util_js_1.getParsedType)(data)
        };
        const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
        const result = await ((0, parseUtil_js_1.isAsync)(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
        return handleResult(ctx, result);
      }
      refine(check2, message) {
        const getIssueProperties = (val) => {
          if (typeof message === "string" || typeof message === "undefined") {
            return { message };
          } else if (typeof message === "function") {
            return message(val);
          } else {
            return message;
          }
        };
        return this._refinement((val, ctx) => {
          const result = check2(val);
          const setError = () => ctx.addIssue({
            code: ZodError_js_1.ZodIssueCode.custom,
            ...getIssueProperties(val)
          });
          if (typeof Promise !== "undefined" && result instanceof Promise) {
            return result.then((data) => {
              if (!data) {
                setError();
                return false;
              } else {
                return true;
              }
            });
          }
          if (!result) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      refinement(check2, refinementData) {
        return this._refinement((val, ctx) => {
          if (!check2(val)) {
            ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
            return false;
          } else {
            return true;
          }
        });
      }
      _refinement(refinement) {
        return new ZodEffects({
          schema: this,
          typeName: ZodFirstPartyTypeKind.ZodEffects,
          effect: { type: "refinement", refinement }
        });
      }
      superRefine(refinement) {
        return this._refinement(refinement);
      }
      constructor(def) {
        this.spa = this.safeParseAsync;
        this._def = def;
        this.parse = this.parse.bind(this);
        this.safeParse = this.safeParse.bind(this);
        this.parseAsync = this.parseAsync.bind(this);
        this.safeParseAsync = this.safeParseAsync.bind(this);
        this.spa = this.spa.bind(this);
        this.refine = this.refine.bind(this);
        this.refinement = this.refinement.bind(this);
        this.superRefine = this.superRefine.bind(this);
        this.optional = this.optional.bind(this);
        this.nullable = this.nullable.bind(this);
        this.nullish = this.nullish.bind(this);
        this.array = this.array.bind(this);
        this.promise = this.promise.bind(this);
        this.or = this.or.bind(this);
        this.and = this.and.bind(this);
        this.transform = this.transform.bind(this);
        this.brand = this.brand.bind(this);
        this.default = this.default.bind(this);
        this.catch = this.catch.bind(this);
        this.describe = this.describe.bind(this);
        this.pipe = this.pipe.bind(this);
        this.readonly = this.readonly.bind(this);
        this.isNullable = this.isNullable.bind(this);
        this.isOptional = this.isOptional.bind(this);
        this["~standard"] = {
          version: 1,
          vendor: "zod",
          validate: (data) => this["~validate"](data)
        };
      }
      optional() {
        return ZodOptional.create(this, this._def);
      }
      nullable() {
        return ZodNullable.create(this, this._def);
      }
      nullish() {
        return this.nullable().optional();
      }
      array() {
        return ZodArray.create(this);
      }
      promise() {
        return ZodPromise.create(this, this._def);
      }
      or(option) {
        return ZodUnion.create([this, option], this._def);
      }
      and(incoming) {
        return ZodIntersection.create(this, incoming, this._def);
      }
      transform(transform) {
        return new ZodEffects({
          ...processCreateParams(this._def),
          schema: this,
          typeName: ZodFirstPartyTypeKind.ZodEffects,
          effect: { type: "transform", transform }
        });
      }
      default(def) {
        const defaultValueFunc = typeof def === "function" ? def : () => def;
        return new ZodDefault({
          ...processCreateParams(this._def),
          innerType: this,
          defaultValue: defaultValueFunc,
          typeName: ZodFirstPartyTypeKind.ZodDefault
        });
      }
      brand() {
        return new ZodBranded({
          typeName: ZodFirstPartyTypeKind.ZodBranded,
          type: this,
          ...processCreateParams(this._def)
        });
      }
      catch(def) {
        const catchValueFunc = typeof def === "function" ? def : () => def;
        return new ZodCatch({
          ...processCreateParams(this._def),
          innerType: this,
          catchValue: catchValueFunc,
          typeName: ZodFirstPartyTypeKind.ZodCatch
        });
      }
      describe(description) {
        const This = this.constructor;
        return new This({
          ...this._def,
          description
        });
      }
      pipe(target) {
        return ZodPipeline.create(this, target);
      }
      readonly() {
        return ZodReadonly.create(this);
      }
      isOptional() {
        return this.safeParse(void 0).success;
      }
      isNullable() {
        return this.safeParse(null).success;
      }
    };
    exports.ZodType = ZodType;
    exports.Schema = ZodType;
    exports.ZodSchema = ZodType;
    var cuidRegex = /^c[^\s-]{8,}$/i;
    var cuid2Regex = /^[0-9a-z]+$/;
    var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
    var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
    var nanoidRegex = /^[a-z0-9_-]{21}$/i;
    var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
    var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
    var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
    var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
    var emojiRegex;
    var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
    var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
    var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
    var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
    var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
    var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
    var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
    var dateRegex = new RegExp(`^${dateRegexSource}$`);
    function timeRegexSource(args) {
      let secondsRegexSource = `[0-5]\\d`;
      if (args.precision) {
        secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
      } else if (args.precision == null) {
        secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
      }
      const secondsQuantifier = args.precision ? "+" : "?";
      return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
    }
    function timeRegex(args) {
      return new RegExp(`^${timeRegexSource(args)}$`);
    }
    function datetimeRegex(args) {
      let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
      const opts = [];
      opts.push(args.local ? `Z?` : `Z`);
      if (args.offset)
        opts.push(`([+-]\\d{2}:?\\d{2})`);
      regex = `${regex}(${opts.join("|")})`;
      return new RegExp(`^${regex}$`);
    }
    function isValidIP(ip, version) {
      if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
        return true;
      }
      if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
        return true;
      }
      return false;
    }
    function isValidJWT(jwt, alg) {
      if (!jwtRegex.test(jwt))
        return false;
      try {
        const [header] = jwt.split(".");
        if (!header)
          return false;
        const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
        const decoded = JSON.parse(atob(base64));
        if (typeof decoded !== "object" || decoded === null)
          return false;
        if ("typ" in decoded && decoded?.typ !== "JWT")
          return false;
        if (!decoded.alg)
          return false;
        if (alg && decoded.alg !== alg)
          return false;
        return true;
      } catch {
        return false;
      }
    }
    function isValidCidr(ip, version) {
      if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
        return true;
      }
      if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
        return true;
      }
      return false;
    }
    var ZodString = class _ZodString extends ZodType {
      _parse(input) {
        if (this._def.coerce) {
          input.data = String(input.data);
        }
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.string) {
          const ctx2 = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx2, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.string,
            received: ctx2.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const status = new parseUtil_js_1.ParseStatus();
        let ctx = void 0;
        for (const check2 of this._def.checks) {
          if (check2.kind === "min") {
            if (input.data.length < check2.value) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_small,
                minimum: check2.value,
                type: "string",
                inclusive: true,
                exact: false,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "max") {
            if (input.data.length > check2.value) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_big,
                maximum: check2.value,
                type: "string",
                inclusive: true,
                exact: false,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "length") {
            const tooBig = input.data.length > check2.value;
            const tooSmall = input.data.length < check2.value;
            if (tooBig || tooSmall) {
              ctx = this._getOrReturnCtx(input, ctx);
              if (tooBig) {
                (0, parseUtil_js_1.addIssueToContext)(ctx, {
                  code: ZodError_js_1.ZodIssueCode.too_big,
                  maximum: check2.value,
                  type: "string",
                  inclusive: true,
                  exact: true,
                  message: check2.message
                });
              } else if (tooSmall) {
                (0, parseUtil_js_1.addIssueToContext)(ctx, {
                  code: ZodError_js_1.ZodIssueCode.too_small,
                  minimum: check2.value,
                  type: "string",
                  inclusive: true,
                  exact: true,
                  message: check2.message
                });
              }
              status.dirty();
            }
          } else if (check2.kind === "email") {
            if (!emailRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "email",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "emoji") {
            if (!emojiRegex) {
              emojiRegex = new RegExp(_emojiRegex, "u");
            }
            if (!emojiRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "emoji",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "uuid") {
            if (!uuidRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "uuid",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "nanoid") {
            if (!nanoidRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "nanoid",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "cuid") {
            if (!cuidRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "cuid",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "cuid2") {
            if (!cuid2Regex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "cuid2",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "ulid") {
            if (!ulidRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "ulid",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "url") {
            try {
              new URL(input.data);
            } catch {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "url",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "regex") {
            check2.regex.lastIndex = 0;
            const testResult = check2.regex.test(input.data);
            if (!testResult) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "regex",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "trim") {
            input.data = input.data.trim();
          } else if (check2.kind === "includes") {
            if (!input.data.includes(check2.value, check2.position)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: { includes: check2.value, position: check2.position },
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "toLowerCase") {
            input.data = input.data.toLowerCase();
          } else if (check2.kind === "toUpperCase") {
            input.data = input.data.toUpperCase();
          } else if (check2.kind === "startsWith") {
            if (!input.data.startsWith(check2.value)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: { startsWith: check2.value },
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "endsWith") {
            if (!input.data.endsWith(check2.value)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: { endsWith: check2.value },
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "datetime") {
            const regex = datetimeRegex(check2);
            if (!regex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: "datetime",
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "date") {
            const regex = dateRegex;
            if (!regex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: "date",
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "time") {
            const regex = timeRegex(check2);
            if (!regex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                validation: "time",
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "duration") {
            if (!durationRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "duration",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "ip") {
            if (!isValidIP(input.data, check2.version)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "ip",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "jwt") {
            if (!isValidJWT(input.data, check2.alg)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "jwt",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "cidr") {
            if (!isValidCidr(input.data, check2.version)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "cidr",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "base64") {
            if (!base64Regex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "base64",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "base64url") {
            if (!base64urlRegex.test(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                validation: "base64url",
                code: ZodError_js_1.ZodIssueCode.invalid_string,
                message: check2.message
              });
              status.dirty();
            }
          } else {
            util_js_1.util.assertNever(check2);
          }
        }
        return { status: status.value, value: input.data };
      }
      _regex(regex, validation, message) {
        return this.refinement((data) => regex.test(data), {
          validation,
          code: ZodError_js_1.ZodIssueCode.invalid_string,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      _addCheck(check2) {
        return new _ZodString({
          ...this._def,
          checks: [...this._def.checks, check2]
        });
      }
      email(message) {
        return this._addCheck({ kind: "email", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      url(message) {
        return this._addCheck({ kind: "url", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      emoji(message) {
        return this._addCheck({ kind: "emoji", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      uuid(message) {
        return this._addCheck({ kind: "uuid", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      nanoid(message) {
        return this._addCheck({ kind: "nanoid", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      cuid(message) {
        return this._addCheck({ kind: "cuid", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      cuid2(message) {
        return this._addCheck({ kind: "cuid2", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      ulid(message) {
        return this._addCheck({ kind: "ulid", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      base64(message) {
        return this._addCheck({ kind: "base64", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      base64url(message) {
        return this._addCheck({
          kind: "base64url",
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      jwt(options) {
        return this._addCheck({ kind: "jwt", ...errorUtil_js_1.errorUtil.errToObj(options) });
      }
      ip(options) {
        return this._addCheck({ kind: "ip", ...errorUtil_js_1.errorUtil.errToObj(options) });
      }
      cidr(options) {
        return this._addCheck({ kind: "cidr", ...errorUtil_js_1.errorUtil.errToObj(options) });
      }
      datetime(options) {
        if (typeof options === "string") {
          return this._addCheck({
            kind: "datetime",
            precision: null,
            offset: false,
            local: false,
            message: options
          });
        }
        return this._addCheck({
          kind: "datetime",
          precision: typeof options?.precision === "undefined" ? null : options?.precision,
          offset: options?.offset ?? false,
          local: options?.local ?? false,
          ...errorUtil_js_1.errorUtil.errToObj(options?.message)
        });
      }
      date(message) {
        return this._addCheck({ kind: "date", message });
      }
      time(options) {
        if (typeof options === "string") {
          return this._addCheck({
            kind: "time",
            precision: null,
            message: options
          });
        }
        return this._addCheck({
          kind: "time",
          precision: typeof options?.precision === "undefined" ? null : options?.precision,
          ...errorUtil_js_1.errorUtil.errToObj(options?.message)
        });
      }
      duration(message) {
        return this._addCheck({ kind: "duration", ...errorUtil_js_1.errorUtil.errToObj(message) });
      }
      regex(regex, message) {
        return this._addCheck({
          kind: "regex",
          regex,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      includes(value, options) {
        return this._addCheck({
          kind: "includes",
          value,
          position: options?.position,
          ...errorUtil_js_1.errorUtil.errToObj(options?.message)
        });
      }
      startsWith(value, message) {
        return this._addCheck({
          kind: "startsWith",
          value,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      endsWith(value, message) {
        return this._addCheck({
          kind: "endsWith",
          value,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      min(minLength, message) {
        return this._addCheck({
          kind: "min",
          value: minLength,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      max(maxLength, message) {
        return this._addCheck({
          kind: "max",
          value: maxLength,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      length(len, message) {
        return this._addCheck({
          kind: "length",
          value: len,
          ...errorUtil_js_1.errorUtil.errToObj(message)
        });
      }
      /**
       * Equivalent to `.min(1)`
       */
      nonempty(message) {
        return this.min(1, errorUtil_js_1.errorUtil.errToObj(message));
      }
      trim() {
        return new _ZodString({
          ...this._def,
          checks: [...this._def.checks, { kind: "trim" }]
        });
      }
      toLowerCase() {
        return new _ZodString({
          ...this._def,
          checks: [...this._def.checks, { kind: "toLowerCase" }]
        });
      }
      toUpperCase() {
        return new _ZodString({
          ...this._def,
          checks: [...this._def.checks, { kind: "toUpperCase" }]
        });
      }
      get isDatetime() {
        return !!this._def.checks.find((ch) => ch.kind === "datetime");
      }
      get isDate() {
        return !!this._def.checks.find((ch) => ch.kind === "date");
      }
      get isTime() {
        return !!this._def.checks.find((ch) => ch.kind === "time");
      }
      get isDuration() {
        return !!this._def.checks.find((ch) => ch.kind === "duration");
      }
      get isEmail() {
        return !!this._def.checks.find((ch) => ch.kind === "email");
      }
      get isURL() {
        return !!this._def.checks.find((ch) => ch.kind === "url");
      }
      get isEmoji() {
        return !!this._def.checks.find((ch) => ch.kind === "emoji");
      }
      get isUUID() {
        return !!this._def.checks.find((ch) => ch.kind === "uuid");
      }
      get isNANOID() {
        return !!this._def.checks.find((ch) => ch.kind === "nanoid");
      }
      get isCUID() {
        return !!this._def.checks.find((ch) => ch.kind === "cuid");
      }
      get isCUID2() {
        return !!this._def.checks.find((ch) => ch.kind === "cuid2");
      }
      get isULID() {
        return !!this._def.checks.find((ch) => ch.kind === "ulid");
      }
      get isIP() {
        return !!this._def.checks.find((ch) => ch.kind === "ip");
      }
      get isCIDR() {
        return !!this._def.checks.find((ch) => ch.kind === "cidr");
      }
      get isBase64() {
        return !!this._def.checks.find((ch) => ch.kind === "base64");
      }
      get isBase64url() {
        return !!this._def.checks.find((ch) => ch.kind === "base64url");
      }
      get minLength() {
        let min = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "min") {
            if (min === null || ch.value > min)
              min = ch.value;
          }
        }
        return min;
      }
      get maxLength() {
        let max = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "max") {
            if (max === null || ch.value < max)
              max = ch.value;
          }
        }
        return max;
      }
    };
    exports.ZodString = ZodString;
    ZodString.create = (params) => {
      return new ZodString({
        checks: [],
        typeName: ZodFirstPartyTypeKind.ZodString,
        coerce: params?.coerce ?? false,
        ...processCreateParams(params)
      });
    };
    function floatSafeRemainder(val, step) {
      const valDecCount = (val.toString().split(".")[1] || "").length;
      const stepDecCount = (step.toString().split(".")[1] || "").length;
      const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
      const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
      const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
      return valInt % stepInt / 10 ** decCount;
    }
    var ZodNumber = class _ZodNumber extends ZodType {
      constructor() {
        super(...arguments);
        this.min = this.gte;
        this.max = this.lte;
        this.step = this.multipleOf;
      }
      _parse(input) {
        if (this._def.coerce) {
          input.data = Number(input.data);
        }
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.number) {
          const ctx2 = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx2, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.number,
            received: ctx2.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        let ctx = void 0;
        const status = new parseUtil_js_1.ParseStatus();
        for (const check2 of this._def.checks) {
          if (check2.kind === "int") {
            if (!util_js_1.util.isInteger(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.invalid_type,
                expected: "integer",
                received: "float",
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "min") {
            const tooSmall = check2.inclusive ? input.data < check2.value : input.data <= check2.value;
            if (tooSmall) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_small,
                minimum: check2.value,
                type: "number",
                inclusive: check2.inclusive,
                exact: false,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "max") {
            const tooBig = check2.inclusive ? input.data > check2.value : input.data >= check2.value;
            if (tooBig) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_big,
                maximum: check2.value,
                type: "number",
                inclusive: check2.inclusive,
                exact: false,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "multipleOf") {
            if (floatSafeRemainder(input.data, check2.value) !== 0) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.not_multiple_of,
                multipleOf: check2.value,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "finite") {
            if (!Number.isFinite(input.data)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.not_finite,
                message: check2.message
              });
              status.dirty();
            }
          } else {
            util_js_1.util.assertNever(check2);
          }
        }
        return { status: status.value, value: input.data };
      }
      gte(value, message) {
        return this.setLimit("min", value, true, errorUtil_js_1.errorUtil.toString(message));
      }
      gt(value, message) {
        return this.setLimit("min", value, false, errorUtil_js_1.errorUtil.toString(message));
      }
      lte(value, message) {
        return this.setLimit("max", value, true, errorUtil_js_1.errorUtil.toString(message));
      }
      lt(value, message) {
        return this.setLimit("max", value, false, errorUtil_js_1.errorUtil.toString(message));
      }
      setLimit(kind, value, inclusive, message) {
        return new _ZodNumber({
          ...this._def,
          checks: [
            ...this._def.checks,
            {
              kind,
              value,
              inclusive,
              message: errorUtil_js_1.errorUtil.toString(message)
            }
          ]
        });
      }
      _addCheck(check2) {
        return new _ZodNumber({
          ...this._def,
          checks: [...this._def.checks, check2]
        });
      }
      int(message) {
        return this._addCheck({
          kind: "int",
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      positive(message) {
        return this._addCheck({
          kind: "min",
          value: 0,
          inclusive: false,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      negative(message) {
        return this._addCheck({
          kind: "max",
          value: 0,
          inclusive: false,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      nonpositive(message) {
        return this._addCheck({
          kind: "max",
          value: 0,
          inclusive: true,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      nonnegative(message) {
        return this._addCheck({
          kind: "min",
          value: 0,
          inclusive: true,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      multipleOf(value, message) {
        return this._addCheck({
          kind: "multipleOf",
          value,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      finite(message) {
        return this._addCheck({
          kind: "finite",
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      safe(message) {
        return this._addCheck({
          kind: "min",
          inclusive: true,
          value: Number.MIN_SAFE_INTEGER,
          message: errorUtil_js_1.errorUtil.toString(message)
        })._addCheck({
          kind: "max",
          inclusive: true,
          value: Number.MAX_SAFE_INTEGER,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      get minValue() {
        let min = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "min") {
            if (min === null || ch.value > min)
              min = ch.value;
          }
        }
        return min;
      }
      get maxValue() {
        let max = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "max") {
            if (max === null || ch.value < max)
              max = ch.value;
          }
        }
        return max;
      }
      get isInt() {
        return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util_js_1.util.isInteger(ch.value));
      }
      get isFinite() {
        let max = null;
        let min = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
            return true;
          } else if (ch.kind === "min") {
            if (min === null || ch.value > min)
              min = ch.value;
          } else if (ch.kind === "max") {
            if (max === null || ch.value < max)
              max = ch.value;
          }
        }
        return Number.isFinite(min) && Number.isFinite(max);
      }
    };
    exports.ZodNumber = ZodNumber;
    ZodNumber.create = (params) => {
      return new ZodNumber({
        checks: [],
        typeName: ZodFirstPartyTypeKind.ZodNumber,
        coerce: params?.coerce || false,
        ...processCreateParams(params)
      });
    };
    var ZodBigInt = class _ZodBigInt extends ZodType {
      constructor() {
        super(...arguments);
        this.min = this.gte;
        this.max = this.lte;
      }
      _parse(input) {
        if (this._def.coerce) {
          try {
            input.data = BigInt(input.data);
          } catch {
            return this._getInvalidInput(input);
          }
        }
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.bigint) {
          return this._getInvalidInput(input);
        }
        let ctx = void 0;
        const status = new parseUtil_js_1.ParseStatus();
        for (const check2 of this._def.checks) {
          if (check2.kind === "min") {
            const tooSmall = check2.inclusive ? input.data < check2.value : input.data <= check2.value;
            if (tooSmall) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_small,
                type: "bigint",
                minimum: check2.value,
                inclusive: check2.inclusive,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "max") {
            const tooBig = check2.inclusive ? input.data > check2.value : input.data >= check2.value;
            if (tooBig) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_big,
                type: "bigint",
                maximum: check2.value,
                inclusive: check2.inclusive,
                message: check2.message
              });
              status.dirty();
            }
          } else if (check2.kind === "multipleOf") {
            if (input.data % check2.value !== BigInt(0)) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.not_multiple_of,
                multipleOf: check2.value,
                message: check2.message
              });
              status.dirty();
            }
          } else {
            util_js_1.util.assertNever(check2);
          }
        }
        return { status: status.value, value: input.data };
      }
      _getInvalidInput(input) {
        const ctx = this._getOrReturnCtx(input);
        (0, parseUtil_js_1.addIssueToContext)(ctx, {
          code: ZodError_js_1.ZodIssueCode.invalid_type,
          expected: util_js_1.ZodParsedType.bigint,
          received: ctx.parsedType
        });
        return parseUtil_js_1.INVALID;
      }
      gte(value, message) {
        return this.setLimit("min", value, true, errorUtil_js_1.errorUtil.toString(message));
      }
      gt(value, message) {
        return this.setLimit("min", value, false, errorUtil_js_1.errorUtil.toString(message));
      }
      lte(value, message) {
        return this.setLimit("max", value, true, errorUtil_js_1.errorUtil.toString(message));
      }
      lt(value, message) {
        return this.setLimit("max", value, false, errorUtil_js_1.errorUtil.toString(message));
      }
      setLimit(kind, value, inclusive, message) {
        return new _ZodBigInt({
          ...this._def,
          checks: [
            ...this._def.checks,
            {
              kind,
              value,
              inclusive,
              message: errorUtil_js_1.errorUtil.toString(message)
            }
          ]
        });
      }
      _addCheck(check2) {
        return new _ZodBigInt({
          ...this._def,
          checks: [...this._def.checks, check2]
        });
      }
      positive(message) {
        return this._addCheck({
          kind: "min",
          value: BigInt(0),
          inclusive: false,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      negative(message) {
        return this._addCheck({
          kind: "max",
          value: BigInt(0),
          inclusive: false,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      nonpositive(message) {
        return this._addCheck({
          kind: "max",
          value: BigInt(0),
          inclusive: true,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      nonnegative(message) {
        return this._addCheck({
          kind: "min",
          value: BigInt(0),
          inclusive: true,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      multipleOf(value, message) {
        return this._addCheck({
          kind: "multipleOf",
          value,
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      get minValue() {
        let min = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "min") {
            if (min === null || ch.value > min)
              min = ch.value;
          }
        }
        return min;
      }
      get maxValue() {
        let max = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "max") {
            if (max === null || ch.value < max)
              max = ch.value;
          }
        }
        return max;
      }
    };
    exports.ZodBigInt = ZodBigInt;
    ZodBigInt.create = (params) => {
      return new ZodBigInt({
        checks: [],
        typeName: ZodFirstPartyTypeKind.ZodBigInt,
        coerce: params?.coerce ?? false,
        ...processCreateParams(params)
      });
    };
    var ZodBoolean = class extends ZodType {
      _parse(input) {
        if (this._def.coerce) {
          input.data = Boolean(input.data);
        }
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.boolean) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.boolean,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodBoolean = ZodBoolean;
    ZodBoolean.create = (params) => {
      return new ZodBoolean({
        typeName: ZodFirstPartyTypeKind.ZodBoolean,
        coerce: params?.coerce || false,
        ...processCreateParams(params)
      });
    };
    var ZodDate = class _ZodDate extends ZodType {
      _parse(input) {
        if (this._def.coerce) {
          input.data = new Date(input.data);
        }
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.date) {
          const ctx2 = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx2, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.date,
            received: ctx2.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        if (Number.isNaN(input.data.getTime())) {
          const ctx2 = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx2, {
            code: ZodError_js_1.ZodIssueCode.invalid_date
          });
          return parseUtil_js_1.INVALID;
        }
        const status = new parseUtil_js_1.ParseStatus();
        let ctx = void 0;
        for (const check2 of this._def.checks) {
          if (check2.kind === "min") {
            if (input.data.getTime() < check2.value) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_small,
                message: check2.message,
                inclusive: true,
                exact: false,
                minimum: check2.value,
                type: "date"
              });
              status.dirty();
            }
          } else if (check2.kind === "max") {
            if (input.data.getTime() > check2.value) {
              ctx = this._getOrReturnCtx(input, ctx);
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.too_big,
                message: check2.message,
                inclusive: true,
                exact: false,
                maximum: check2.value,
                type: "date"
              });
              status.dirty();
            }
          } else {
            util_js_1.util.assertNever(check2);
          }
        }
        return {
          status: status.value,
          value: new Date(input.data.getTime())
        };
      }
      _addCheck(check2) {
        return new _ZodDate({
          ...this._def,
          checks: [...this._def.checks, check2]
        });
      }
      min(minDate, message) {
        return this._addCheck({
          kind: "min",
          value: minDate.getTime(),
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      max(maxDate, message) {
        return this._addCheck({
          kind: "max",
          value: maxDate.getTime(),
          message: errorUtil_js_1.errorUtil.toString(message)
        });
      }
      get minDate() {
        let min = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "min") {
            if (min === null || ch.value > min)
              min = ch.value;
          }
        }
        return min != null ? new Date(min) : null;
      }
      get maxDate() {
        let max = null;
        for (const ch of this._def.checks) {
          if (ch.kind === "max") {
            if (max === null || ch.value < max)
              max = ch.value;
          }
        }
        return max != null ? new Date(max) : null;
      }
    };
    exports.ZodDate = ZodDate;
    ZodDate.create = (params) => {
      return new ZodDate({
        checks: [],
        coerce: params?.coerce || false,
        typeName: ZodFirstPartyTypeKind.ZodDate,
        ...processCreateParams(params)
      });
    };
    var ZodSymbol = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.symbol) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.symbol,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodSymbol = ZodSymbol;
    ZodSymbol.create = (params) => {
      return new ZodSymbol({
        typeName: ZodFirstPartyTypeKind.ZodSymbol,
        ...processCreateParams(params)
      });
    };
    var ZodUndefined = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.undefined) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.undefined,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodUndefined = ZodUndefined;
    ZodUndefined.create = (params) => {
      return new ZodUndefined({
        typeName: ZodFirstPartyTypeKind.ZodUndefined,
        ...processCreateParams(params)
      });
    };
    var ZodNull = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.null) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.null,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodNull = ZodNull;
    ZodNull.create = (params) => {
      return new ZodNull({
        typeName: ZodFirstPartyTypeKind.ZodNull,
        ...processCreateParams(params)
      });
    };
    var ZodAny = class extends ZodType {
      constructor() {
        super(...arguments);
        this._any = true;
      }
      _parse(input) {
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodAny = ZodAny;
    ZodAny.create = (params) => {
      return new ZodAny({
        typeName: ZodFirstPartyTypeKind.ZodAny,
        ...processCreateParams(params)
      });
    };
    var ZodUnknown = class extends ZodType {
      constructor() {
        super(...arguments);
        this._unknown = true;
      }
      _parse(input) {
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodUnknown = ZodUnknown;
    ZodUnknown.create = (params) => {
      return new ZodUnknown({
        typeName: ZodFirstPartyTypeKind.ZodUnknown,
        ...processCreateParams(params)
      });
    };
    var ZodNever = class extends ZodType {
      _parse(input) {
        const ctx = this._getOrReturnCtx(input);
        (0, parseUtil_js_1.addIssueToContext)(ctx, {
          code: ZodError_js_1.ZodIssueCode.invalid_type,
          expected: util_js_1.ZodParsedType.never,
          received: ctx.parsedType
        });
        return parseUtil_js_1.INVALID;
      }
    };
    exports.ZodNever = ZodNever;
    ZodNever.create = (params) => {
      return new ZodNever({
        typeName: ZodFirstPartyTypeKind.ZodNever,
        ...processCreateParams(params)
      });
    };
    var ZodVoid = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.undefined) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.void,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
    };
    exports.ZodVoid = ZodVoid;
    ZodVoid.create = (params) => {
      return new ZodVoid({
        typeName: ZodFirstPartyTypeKind.ZodVoid,
        ...processCreateParams(params)
      });
    };
    var ZodArray = class _ZodArray extends ZodType {
      _parse(input) {
        const { ctx, status } = this._processInputParams(input);
        const def = this._def;
        if (ctx.parsedType !== util_js_1.ZodParsedType.array) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.array,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        if (def.exactLength !== null) {
          const tooBig = ctx.data.length > def.exactLength.value;
          const tooSmall = ctx.data.length < def.exactLength.value;
          if (tooBig || tooSmall) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: tooBig ? ZodError_js_1.ZodIssueCode.too_big : ZodError_js_1.ZodIssueCode.too_small,
              minimum: tooSmall ? def.exactLength.value : void 0,
              maximum: tooBig ? def.exactLength.value : void 0,
              type: "array",
              inclusive: true,
              exact: true,
              message: def.exactLength.message
            });
            status.dirty();
          }
        }
        if (def.minLength !== null) {
          if (ctx.data.length < def.minLength.value) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: ZodError_js_1.ZodIssueCode.too_small,
              minimum: def.minLength.value,
              type: "array",
              inclusive: true,
              exact: false,
              message: def.minLength.message
            });
            status.dirty();
          }
        }
        if (def.maxLength !== null) {
          if (ctx.data.length > def.maxLength.value) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: ZodError_js_1.ZodIssueCode.too_big,
              maximum: def.maxLength.value,
              type: "array",
              inclusive: true,
              exact: false,
              message: def.maxLength.message
            });
            status.dirty();
          }
        }
        if (ctx.common.async) {
          return Promise.all([...ctx.data].map((item, i) => {
            return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
          })).then((result2) => {
            return parseUtil_js_1.ParseStatus.mergeArray(status, result2);
          });
        }
        const result = [...ctx.data].map((item, i) => {
          return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
        });
        return parseUtil_js_1.ParseStatus.mergeArray(status, result);
      }
      get element() {
        return this._def.type;
      }
      min(minLength, message) {
        return new _ZodArray({
          ...this._def,
          minLength: { value: minLength, message: errorUtil_js_1.errorUtil.toString(message) }
        });
      }
      max(maxLength, message) {
        return new _ZodArray({
          ...this._def,
          maxLength: { value: maxLength, message: errorUtil_js_1.errorUtil.toString(message) }
        });
      }
      length(len, message) {
        return new _ZodArray({
          ...this._def,
          exactLength: { value: len, message: errorUtil_js_1.errorUtil.toString(message) }
        });
      }
      nonempty(message) {
        return this.min(1, message);
      }
    };
    exports.ZodArray = ZodArray;
    ZodArray.create = (schema2, params) => {
      return new ZodArray({
        type: schema2,
        minLength: null,
        maxLength: null,
        exactLength: null,
        typeName: ZodFirstPartyTypeKind.ZodArray,
        ...processCreateParams(params)
      });
    };
    function deepPartialify(schema2) {
      if (schema2 instanceof ZodObject) {
        const newShape = {};
        for (const key in schema2.shape) {
          const fieldSchema = schema2.shape[key];
          newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
        }
        return new ZodObject({
          ...schema2._def,
          shape: () => newShape
        });
      } else if (schema2 instanceof ZodArray) {
        return new ZodArray({
          ...schema2._def,
          type: deepPartialify(schema2.element)
        });
      } else if (schema2 instanceof ZodOptional) {
        return ZodOptional.create(deepPartialify(schema2.unwrap()));
      } else if (schema2 instanceof ZodNullable) {
        return ZodNullable.create(deepPartialify(schema2.unwrap()));
      } else if (schema2 instanceof ZodTuple) {
        return ZodTuple.create(schema2.items.map((item) => deepPartialify(item)));
      } else {
        return schema2;
      }
    }
    var ZodObject = class _ZodObject extends ZodType {
      constructor() {
        super(...arguments);
        this._cached = null;
        this.nonstrict = this.passthrough;
        this.augment = this.extend;
      }
      _getCached() {
        if (this._cached !== null)
          return this._cached;
        const shape = this._def.shape();
        const keys = util_js_1.util.objectKeys(shape);
        this._cached = { shape, keys };
        return this._cached;
      }
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.object) {
          const ctx2 = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx2, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.object,
            received: ctx2.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const { status, ctx } = this._processInputParams(input);
        const { shape, keys: shapeKeys } = this._getCached();
        const extraKeys = [];
        if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
          for (const key in ctx.data) {
            if (!shapeKeys.includes(key)) {
              extraKeys.push(key);
            }
          }
        }
        const pairs = [];
        for (const key of shapeKeys) {
          const keyValidator = shape[key];
          const value = ctx.data[key];
          pairs.push({
            key: { status: "valid", value: key },
            value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
            alwaysSet: key in ctx.data
          });
        }
        if (this._def.catchall instanceof ZodNever) {
          const unknownKeys = this._def.unknownKeys;
          if (unknownKeys === "passthrough") {
            for (const key of extraKeys) {
              pairs.push({
                key: { status: "valid", value: key },
                value: { status: "valid", value: ctx.data[key] }
              });
            }
          } else if (unknownKeys === "strict") {
            if (extraKeys.length > 0) {
              (0, parseUtil_js_1.addIssueToContext)(ctx, {
                code: ZodError_js_1.ZodIssueCode.unrecognized_keys,
                keys: extraKeys
              });
              status.dirty();
            }
          } else if (unknownKeys === "strip") {
          } else {
            throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
          }
        } else {
          const catchall = this._def.catchall;
          for (const key of extraKeys) {
            const value = ctx.data[key];
            pairs.push({
              key: { status: "valid", value: key },
              value: catchall._parse(
                new ParseInputLazyPath(ctx, value, ctx.path, key)
                //, ctx.child(key), value, getParsedType(value)
              ),
              alwaysSet: key in ctx.data
            });
          }
        }
        if (ctx.common.async) {
          return Promise.resolve().then(async () => {
            const syncPairs = [];
            for (const pair of pairs) {
              const key = await pair.key;
              const value = await pair.value;
              syncPairs.push({
                key,
                value,
                alwaysSet: pair.alwaysSet
              });
            }
            return syncPairs;
          }).then((syncPairs) => {
            return parseUtil_js_1.ParseStatus.mergeObjectSync(status, syncPairs);
          });
        } else {
          return parseUtil_js_1.ParseStatus.mergeObjectSync(status, pairs);
        }
      }
      get shape() {
        return this._def.shape();
      }
      strict(message) {
        errorUtil_js_1.errorUtil.errToObj;
        return new _ZodObject({
          ...this._def,
          unknownKeys: "strict",
          ...message !== void 0 ? {
            errorMap: (issue, ctx) => {
              const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
              if (issue.code === "unrecognized_keys")
                return {
                  message: errorUtil_js_1.errorUtil.errToObj(message).message ?? defaultError
                };
              return {
                message: defaultError
              };
            }
          } : {}
        });
      }
      strip() {
        return new _ZodObject({
          ...this._def,
          unknownKeys: "strip"
        });
      }
      passthrough() {
        return new _ZodObject({
          ...this._def,
          unknownKeys: "passthrough"
        });
      }
      // const AugmentFactory =
      //   <Def extends ZodObjectDef>(def: Def) =>
      //   <Augmentation extends ZodRawShape>(
      //     augmentation: Augmentation
      //   ): ZodObject<
      //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
      //     Def["unknownKeys"],
      //     Def["catchall"]
      //   > => {
      //     return new ZodObject({
      //       ...def,
      //       shape: () => ({
      //         ...def.shape(),
      //         ...augmentation,
      //       }),
      //     }) as any;
      //   };
      extend(augmentation) {
        return new _ZodObject({
          ...this._def,
          shape: () => ({
            ...this._def.shape(),
            ...augmentation
          })
        });
      }
      /**
       * Prior to zod@1.0.12 there was a bug in the
       * inferred type of merged objects. Please
       * upgrade if you are experiencing issues.
       */
      merge(merging) {
        const merged = new _ZodObject({
          unknownKeys: merging._def.unknownKeys,
          catchall: merging._def.catchall,
          shape: () => ({
            ...this._def.shape(),
            ...merging._def.shape()
          }),
          typeName: ZodFirstPartyTypeKind.ZodObject
        });
        return merged;
      }
      // merge<
      //   Incoming extends AnyZodObject,
      //   Augmentation extends Incoming["shape"],
      //   NewOutput extends {
      //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
      //       ? Augmentation[k]["_output"]
      //       : k extends keyof Output
      //       ? Output[k]
      //       : never;
      //   },
      //   NewInput extends {
      //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
      //       ? Augmentation[k]["_input"]
      //       : k extends keyof Input
      //       ? Input[k]
      //       : never;
      //   }
      // >(
      //   merging: Incoming
      // ): ZodObject<
      //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
      //   Incoming["_def"]["unknownKeys"],
      //   Incoming["_def"]["catchall"],
      //   NewOutput,
      //   NewInput
      // > {
      //   const merged: any = new ZodObject({
      //     unknownKeys: merging._def.unknownKeys,
      //     catchall: merging._def.catchall,
      //     shape: () =>
      //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
      //     typeName: ZodFirstPartyTypeKind.ZodObject,
      //   }) as any;
      //   return merged;
      // }
      setKey(key, schema2) {
        return this.augment({ [key]: schema2 });
      }
      // merge<Incoming extends AnyZodObject>(
      //   merging: Incoming
      // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
      // ZodObject<
      //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
      //   Incoming["_def"]["unknownKeys"],
      //   Incoming["_def"]["catchall"]
      // > {
      //   // const mergedShape = objectUtil.mergeShapes(
      //   //   this._def.shape(),
      //   //   merging._def.shape()
      //   // );
      //   const merged: any = new ZodObject({
      //     unknownKeys: merging._def.unknownKeys,
      //     catchall: merging._def.catchall,
      //     shape: () =>
      //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
      //     typeName: ZodFirstPartyTypeKind.ZodObject,
      //   }) as any;
      //   return merged;
      // }
      catchall(index) {
        return new _ZodObject({
          ...this._def,
          catchall: index
        });
      }
      pick(mask) {
        const shape = {};
        for (const key of util_js_1.util.objectKeys(mask)) {
          if (mask[key] && this.shape[key]) {
            shape[key] = this.shape[key];
          }
        }
        return new _ZodObject({
          ...this._def,
          shape: () => shape
        });
      }
      omit(mask) {
        const shape = {};
        for (const key of util_js_1.util.objectKeys(this.shape)) {
          if (!mask[key]) {
            shape[key] = this.shape[key];
          }
        }
        return new _ZodObject({
          ...this._def,
          shape: () => shape
        });
      }
      /**
       * @deprecated
       */
      deepPartial() {
        return deepPartialify(this);
      }
      partial(mask) {
        const newShape = {};
        for (const key of util_js_1.util.objectKeys(this.shape)) {
          const fieldSchema = this.shape[key];
          if (mask && !mask[key]) {
            newShape[key] = fieldSchema;
          } else {
            newShape[key] = fieldSchema.optional();
          }
        }
        return new _ZodObject({
          ...this._def,
          shape: () => newShape
        });
      }
      required(mask) {
        const newShape = {};
        for (const key of util_js_1.util.objectKeys(this.shape)) {
          if (mask && !mask[key]) {
            newShape[key] = this.shape[key];
          } else {
            const fieldSchema = this.shape[key];
            let newField = fieldSchema;
            while (newField instanceof ZodOptional) {
              newField = newField._def.innerType;
            }
            newShape[key] = newField;
          }
        }
        return new _ZodObject({
          ...this._def,
          shape: () => newShape
        });
      }
      keyof() {
        return createZodEnum(util_js_1.util.objectKeys(this.shape));
      }
    };
    exports.ZodObject = ZodObject;
    ZodObject.create = (shape, params) => {
      return new ZodObject({
        shape: () => shape,
        unknownKeys: "strip",
        catchall: ZodNever.create(),
        typeName: ZodFirstPartyTypeKind.ZodObject,
        ...processCreateParams(params)
      });
    };
    ZodObject.strictCreate = (shape, params) => {
      return new ZodObject({
        shape: () => shape,
        unknownKeys: "strict",
        catchall: ZodNever.create(),
        typeName: ZodFirstPartyTypeKind.ZodObject,
        ...processCreateParams(params)
      });
    };
    ZodObject.lazycreate = (shape, params) => {
      return new ZodObject({
        shape,
        unknownKeys: "strip",
        catchall: ZodNever.create(),
        typeName: ZodFirstPartyTypeKind.ZodObject,
        ...processCreateParams(params)
      });
    };
    var ZodUnion = class extends ZodType {
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        const options = this._def.options;
        function handleResults(results) {
          for (const result of results) {
            if (result.result.status === "valid") {
              return result.result;
            }
          }
          for (const result of results) {
            if (result.result.status === "dirty") {
              ctx.common.issues.push(...result.ctx.common.issues);
              return result.result;
            }
          }
          const unionErrors = results.map((result) => new ZodError_js_1.ZodError(result.ctx.common.issues));
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_union,
            unionErrors
          });
          return parseUtil_js_1.INVALID;
        }
        if (ctx.common.async) {
          return Promise.all(options.map(async (option) => {
            const childCtx = {
              ...ctx,
              common: {
                ...ctx.common,
                issues: []
              },
              parent: null
            };
            return {
              result: await option._parseAsync({
                data: ctx.data,
                path: ctx.path,
                parent: childCtx
              }),
              ctx: childCtx
            };
          })).then(handleResults);
        } else {
          let dirty = void 0;
          const issues = [];
          for (const option of options) {
            const childCtx = {
              ...ctx,
              common: {
                ...ctx.common,
                issues: []
              },
              parent: null
            };
            const result = option._parseSync({
              data: ctx.data,
              path: ctx.path,
              parent: childCtx
            });
            if (result.status === "valid") {
              return result;
            } else if (result.status === "dirty" && !dirty) {
              dirty = { result, ctx: childCtx };
            }
            if (childCtx.common.issues.length) {
              issues.push(childCtx.common.issues);
            }
          }
          if (dirty) {
            ctx.common.issues.push(...dirty.ctx.common.issues);
            return dirty.result;
          }
          const unionErrors = issues.map((issues2) => new ZodError_js_1.ZodError(issues2));
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_union,
            unionErrors
          });
          return parseUtil_js_1.INVALID;
        }
      }
      get options() {
        return this._def.options;
      }
    };
    exports.ZodUnion = ZodUnion;
    ZodUnion.create = (types, params) => {
      return new ZodUnion({
        options: types,
        typeName: ZodFirstPartyTypeKind.ZodUnion,
        ...processCreateParams(params)
      });
    };
    var getDiscriminator = (type) => {
      if (type instanceof ZodLazy) {
        return getDiscriminator(type.schema);
      } else if (type instanceof ZodEffects) {
        return getDiscriminator(type.innerType());
      } else if (type instanceof ZodLiteral) {
        return [type.value];
      } else if (type instanceof ZodEnum) {
        return type.options;
      } else if (type instanceof ZodNativeEnum) {
        return util_js_1.util.objectValues(type.enum);
      } else if (type instanceof ZodDefault) {
        return getDiscriminator(type._def.innerType);
      } else if (type instanceof ZodUndefined) {
        return [void 0];
      } else if (type instanceof ZodNull) {
        return [null];
      } else if (type instanceof ZodOptional) {
        return [void 0, ...getDiscriminator(type.unwrap())];
      } else if (type instanceof ZodNullable) {
        return [null, ...getDiscriminator(type.unwrap())];
      } else if (type instanceof ZodBranded) {
        return getDiscriminator(type.unwrap());
      } else if (type instanceof ZodReadonly) {
        return getDiscriminator(type.unwrap());
      } else if (type instanceof ZodCatch) {
        return getDiscriminator(type._def.innerType);
      } else {
        return [];
      }
    };
    var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.object) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.object,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const discriminator = this.discriminator;
        const discriminatorValue = ctx.data[discriminator];
        const option = this.optionsMap.get(discriminatorValue);
        if (!option) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_union_discriminator,
            options: Array.from(this.optionsMap.keys()),
            path: [discriminator]
          });
          return parseUtil_js_1.INVALID;
        }
        if (ctx.common.async) {
          return option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: ctx
          });
        } else {
          return option._parseSync({
            data: ctx.data,
            path: ctx.path,
            parent: ctx
          });
        }
      }
      get discriminator() {
        return this._def.discriminator;
      }
      get options() {
        return this._def.options;
      }
      get optionsMap() {
        return this._def.optionsMap;
      }
      /**
       * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
       * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
       * have a different value for each object in the union.
       * @param discriminator the name of the discriminator property
       * @param types an array of object schemas
       * @param params
       */
      static create(discriminator, options, params) {
        const optionsMap = /* @__PURE__ */ new Map();
        for (const type of options) {
          const discriminatorValues = getDiscriminator(type.shape[discriminator]);
          if (!discriminatorValues.length) {
            throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
          }
          for (const value of discriminatorValues) {
            if (optionsMap.has(value)) {
              throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
            }
            optionsMap.set(value, type);
          }
        }
        return new _ZodDiscriminatedUnion({
          typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
          discriminator,
          options,
          optionsMap,
          ...processCreateParams(params)
        });
      }
    };
    exports.ZodDiscriminatedUnion = ZodDiscriminatedUnion;
    function mergeValues(a, b) {
      const aType = (0, util_js_1.getParsedType)(a);
      const bType = (0, util_js_1.getParsedType)(b);
      if (a === b) {
        return { valid: true, data: a };
      } else if (aType === util_js_1.ZodParsedType.object && bType === util_js_1.ZodParsedType.object) {
        const bKeys = util_js_1.util.objectKeys(b);
        const sharedKeys = util_js_1.util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
        const newObj = { ...a, ...b };
        for (const key of sharedKeys) {
          const sharedValue = mergeValues(a[key], b[key]);
          if (!sharedValue.valid) {
            return { valid: false };
          }
          newObj[key] = sharedValue.data;
        }
        return { valid: true, data: newObj };
      } else if (aType === util_js_1.ZodParsedType.array && bType === util_js_1.ZodParsedType.array) {
        if (a.length !== b.length) {
          return { valid: false };
        }
        const newArray = [];
        for (let index = 0; index < a.length; index++) {
          const itemA = a[index];
          const itemB = b[index];
          const sharedValue = mergeValues(itemA, itemB);
          if (!sharedValue.valid) {
            return { valid: false };
          }
          newArray.push(sharedValue.data);
        }
        return { valid: true, data: newArray };
      } else if (aType === util_js_1.ZodParsedType.date && bType === util_js_1.ZodParsedType.date && +a === +b) {
        return { valid: true, data: a };
      } else {
        return { valid: false };
      }
    }
    var ZodIntersection = class extends ZodType {
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        const handleParsed = (parsedLeft, parsedRight) => {
          if ((0, parseUtil_js_1.isAborted)(parsedLeft) || (0, parseUtil_js_1.isAborted)(parsedRight)) {
            return parseUtil_js_1.INVALID;
          }
          const merged = mergeValues(parsedLeft.value, parsedRight.value);
          if (!merged.valid) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: ZodError_js_1.ZodIssueCode.invalid_intersection_types
            });
            return parseUtil_js_1.INVALID;
          }
          if ((0, parseUtil_js_1.isDirty)(parsedLeft) || (0, parseUtil_js_1.isDirty)(parsedRight)) {
            status.dirty();
          }
          return { status: status.value, value: merged.data };
        };
        if (ctx.common.async) {
          return Promise.all([
            this._def.left._parseAsync({
              data: ctx.data,
              path: ctx.path,
              parent: ctx
            }),
            this._def.right._parseAsync({
              data: ctx.data,
              path: ctx.path,
              parent: ctx
            })
          ]).then(([left, right]) => handleParsed(left, right));
        } else {
          return handleParsed(this._def.left._parseSync({
            data: ctx.data,
            path: ctx.path,
            parent: ctx
          }), this._def.right._parseSync({
            data: ctx.data,
            path: ctx.path,
            parent: ctx
          }));
        }
      }
    };
    exports.ZodIntersection = ZodIntersection;
    ZodIntersection.create = (left, right, params) => {
      return new ZodIntersection({
        left,
        right,
        typeName: ZodFirstPartyTypeKind.ZodIntersection,
        ...processCreateParams(params)
      });
    };
    var ZodTuple = class _ZodTuple extends ZodType {
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.array) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.array,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        if (ctx.data.length < this._def.items.length) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.too_small,
            minimum: this._def.items.length,
            inclusive: true,
            exact: false,
            type: "array"
          });
          return parseUtil_js_1.INVALID;
        }
        const rest = this._def.rest;
        if (!rest && ctx.data.length > this._def.items.length) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.too_big,
            maximum: this._def.items.length,
            inclusive: true,
            exact: false,
            type: "array"
          });
          status.dirty();
        }
        const items = [...ctx.data].map((item, itemIndex) => {
          const schema2 = this._def.items[itemIndex] || this._def.rest;
          if (!schema2)
            return null;
          return schema2._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
        }).filter((x) => !!x);
        if (ctx.common.async) {
          return Promise.all(items).then((results) => {
            return parseUtil_js_1.ParseStatus.mergeArray(status, results);
          });
        } else {
          return parseUtil_js_1.ParseStatus.mergeArray(status, items);
        }
      }
      get items() {
        return this._def.items;
      }
      rest(rest) {
        return new _ZodTuple({
          ...this._def,
          rest
        });
      }
    };
    exports.ZodTuple = ZodTuple;
    ZodTuple.create = (schemas, params) => {
      if (!Array.isArray(schemas)) {
        throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
      }
      return new ZodTuple({
        items: schemas,
        typeName: ZodFirstPartyTypeKind.ZodTuple,
        rest: null,
        ...processCreateParams(params)
      });
    };
    var ZodRecord = class _ZodRecord extends ZodType {
      get keySchema() {
        return this._def.keyType;
      }
      get valueSchema() {
        return this._def.valueType;
      }
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.object) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.object,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const pairs = [];
        const keyType = this._def.keyType;
        const valueType = this._def.valueType;
        for (const key in ctx.data) {
          pairs.push({
            key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
            value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
            alwaysSet: key in ctx.data
          });
        }
        if (ctx.common.async) {
          return parseUtil_js_1.ParseStatus.mergeObjectAsync(status, pairs);
        } else {
          return parseUtil_js_1.ParseStatus.mergeObjectSync(status, pairs);
        }
      }
      get element() {
        return this._def.valueType;
      }
      static create(first, second, third) {
        if (second instanceof ZodType) {
          return new _ZodRecord({
            keyType: first,
            valueType: second,
            typeName: ZodFirstPartyTypeKind.ZodRecord,
            ...processCreateParams(third)
          });
        }
        return new _ZodRecord({
          keyType: ZodString.create(),
          valueType: first,
          typeName: ZodFirstPartyTypeKind.ZodRecord,
          ...processCreateParams(second)
        });
      }
    };
    exports.ZodRecord = ZodRecord;
    var ZodMap = class extends ZodType {
      get keySchema() {
        return this._def.keyType;
      }
      get valueSchema() {
        return this._def.valueType;
      }
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.map) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.map,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const keyType = this._def.keyType;
        const valueType = this._def.valueType;
        const pairs = [...ctx.data.entries()].map(([key, value], index) => {
          return {
            key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
            value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
          };
        });
        if (ctx.common.async) {
          const finalMap = /* @__PURE__ */ new Map();
          return Promise.resolve().then(async () => {
            for (const pair of pairs) {
              const key = await pair.key;
              const value = await pair.value;
              if (key.status === "aborted" || value.status === "aborted") {
                return parseUtil_js_1.INVALID;
              }
              if (key.status === "dirty" || value.status === "dirty") {
                status.dirty();
              }
              finalMap.set(key.value, value.value);
            }
            return { status: status.value, value: finalMap };
          });
        } else {
          const finalMap = /* @__PURE__ */ new Map();
          for (const pair of pairs) {
            const key = pair.key;
            const value = pair.value;
            if (key.status === "aborted" || value.status === "aborted") {
              return parseUtil_js_1.INVALID;
            }
            if (key.status === "dirty" || value.status === "dirty") {
              status.dirty();
            }
            finalMap.set(key.value, value.value);
          }
          return { status: status.value, value: finalMap };
        }
      }
    };
    exports.ZodMap = ZodMap;
    ZodMap.create = (keyType, valueType, params) => {
      return new ZodMap({
        valueType,
        keyType,
        typeName: ZodFirstPartyTypeKind.ZodMap,
        ...processCreateParams(params)
      });
    };
    var ZodSet = class _ZodSet extends ZodType {
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.set) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.set,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const def = this._def;
        if (def.minSize !== null) {
          if (ctx.data.size < def.minSize.value) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: ZodError_js_1.ZodIssueCode.too_small,
              minimum: def.minSize.value,
              type: "set",
              inclusive: true,
              exact: false,
              message: def.minSize.message
            });
            status.dirty();
          }
        }
        if (def.maxSize !== null) {
          if (ctx.data.size > def.maxSize.value) {
            (0, parseUtil_js_1.addIssueToContext)(ctx, {
              code: ZodError_js_1.ZodIssueCode.too_big,
              maximum: def.maxSize.value,
              type: "set",
              inclusive: true,
              exact: false,
              message: def.maxSize.message
            });
            status.dirty();
          }
        }
        const valueType = this._def.valueType;
        function finalizeSet(elements2) {
          const parsedSet = /* @__PURE__ */ new Set();
          for (const element of elements2) {
            if (element.status === "aborted")
              return parseUtil_js_1.INVALID;
            if (element.status === "dirty")
              status.dirty();
            parsedSet.add(element.value);
          }
          return { status: status.value, value: parsedSet };
        }
        const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
        if (ctx.common.async) {
          return Promise.all(elements).then((elements2) => finalizeSet(elements2));
        } else {
          return finalizeSet(elements);
        }
      }
      min(minSize, message) {
        return new _ZodSet({
          ...this._def,
          minSize: { value: minSize, message: errorUtil_js_1.errorUtil.toString(message) }
        });
      }
      max(maxSize, message) {
        return new _ZodSet({
          ...this._def,
          maxSize: { value: maxSize, message: errorUtil_js_1.errorUtil.toString(message) }
        });
      }
      size(size, message) {
        return this.min(size, message).max(size, message);
      }
      nonempty(message) {
        return this.min(1, message);
      }
    };
    exports.ZodSet = ZodSet;
    ZodSet.create = (valueType, params) => {
      return new ZodSet({
        valueType,
        minSize: null,
        maxSize: null,
        typeName: ZodFirstPartyTypeKind.ZodSet,
        ...processCreateParams(params)
      });
    };
    var ZodFunction = class _ZodFunction extends ZodType {
      constructor() {
        super(...arguments);
        this.validate = this.implement;
      }
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.function) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.function,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        function makeArgsIssue(args, error) {
          return (0, parseUtil_js_1.makeIssue)({
            data: args,
            path: ctx.path,
            errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, (0, errors_js_1.getErrorMap)(), errors_js_1.defaultErrorMap].filter((x) => !!x),
            issueData: {
              code: ZodError_js_1.ZodIssueCode.invalid_arguments,
              argumentsError: error
            }
          });
        }
        function makeReturnsIssue(returns, error) {
          return (0, parseUtil_js_1.makeIssue)({
            data: returns,
            path: ctx.path,
            errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, (0, errors_js_1.getErrorMap)(), errors_js_1.defaultErrorMap].filter((x) => !!x),
            issueData: {
              code: ZodError_js_1.ZodIssueCode.invalid_return_type,
              returnTypeError: error
            }
          });
        }
        const params = { errorMap: ctx.common.contextualErrorMap };
        const fn = ctx.data;
        if (this._def.returns instanceof ZodPromise) {
          const me = this;
          return (0, parseUtil_js_1.OK)(async function(...args) {
            const error = new ZodError_js_1.ZodError([]);
            const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
              error.addIssue(makeArgsIssue(args, e));
              throw error;
            });
            const result = await Reflect.apply(fn, this, parsedArgs);
            const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
              error.addIssue(makeReturnsIssue(result, e));
              throw error;
            });
            return parsedReturns;
          });
        } else {
          const me = this;
          return (0, parseUtil_js_1.OK)(function(...args) {
            const parsedArgs = me._def.args.safeParse(args, params);
            if (!parsedArgs.success) {
              throw new ZodError_js_1.ZodError([makeArgsIssue(args, parsedArgs.error)]);
            }
            const result = Reflect.apply(fn, this, parsedArgs.data);
            const parsedReturns = me._def.returns.safeParse(result, params);
            if (!parsedReturns.success) {
              throw new ZodError_js_1.ZodError([makeReturnsIssue(result, parsedReturns.error)]);
            }
            return parsedReturns.data;
          });
        }
      }
      parameters() {
        return this._def.args;
      }
      returnType() {
        return this._def.returns;
      }
      args(...items) {
        return new _ZodFunction({
          ...this._def,
          args: ZodTuple.create(items).rest(ZodUnknown.create())
        });
      }
      returns(returnType) {
        return new _ZodFunction({
          ...this._def,
          returns: returnType
        });
      }
      implement(func) {
        const validatedFunc = this.parse(func);
        return validatedFunc;
      }
      strictImplement(func) {
        const validatedFunc = this.parse(func);
        return validatedFunc;
      }
      static create(args, returns, params) {
        return new _ZodFunction({
          args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
          returns: returns || ZodUnknown.create(),
          typeName: ZodFirstPartyTypeKind.ZodFunction,
          ...processCreateParams(params)
        });
      }
    };
    exports.ZodFunction = ZodFunction;
    var ZodLazy = class extends ZodType {
      get schema() {
        return this._def.getter();
      }
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        const lazySchema = this._def.getter();
        return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
      }
    };
    exports.ZodLazy = ZodLazy;
    ZodLazy.create = (getter, params) => {
      return new ZodLazy({
        getter,
        typeName: ZodFirstPartyTypeKind.ZodLazy,
        ...processCreateParams(params)
      });
    };
    var ZodLiteral = class extends ZodType {
      _parse(input) {
        if (input.data !== this._def.value) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            received: ctx.data,
            code: ZodError_js_1.ZodIssueCode.invalid_literal,
            expected: this._def.value
          });
          return parseUtil_js_1.INVALID;
        }
        return { status: "valid", value: input.data };
      }
      get value() {
        return this._def.value;
      }
    };
    exports.ZodLiteral = ZodLiteral;
    ZodLiteral.create = (value, params) => {
      return new ZodLiteral({
        value,
        typeName: ZodFirstPartyTypeKind.ZodLiteral,
        ...processCreateParams(params)
      });
    };
    function createZodEnum(values, params) {
      return new ZodEnum({
        values,
        typeName: ZodFirstPartyTypeKind.ZodEnum,
        ...processCreateParams(params)
      });
    }
    var ZodEnum = class _ZodEnum extends ZodType {
      _parse(input) {
        if (typeof input.data !== "string") {
          const ctx = this._getOrReturnCtx(input);
          const expectedValues = this._def.values;
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            expected: util_js_1.util.joinValues(expectedValues),
            received: ctx.parsedType,
            code: ZodError_js_1.ZodIssueCode.invalid_type
          });
          return parseUtil_js_1.INVALID;
        }
        if (!this._cache) {
          this._cache = new Set(this._def.values);
        }
        if (!this._cache.has(input.data)) {
          const ctx = this._getOrReturnCtx(input);
          const expectedValues = this._def.values;
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            received: ctx.data,
            code: ZodError_js_1.ZodIssueCode.invalid_enum_value,
            options: expectedValues
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
      get options() {
        return this._def.values;
      }
      get enum() {
        const enumValues = {};
        for (const val of this._def.values) {
          enumValues[val] = val;
        }
        return enumValues;
      }
      get Values() {
        const enumValues = {};
        for (const val of this._def.values) {
          enumValues[val] = val;
        }
        return enumValues;
      }
      get Enum() {
        const enumValues = {};
        for (const val of this._def.values) {
          enumValues[val] = val;
        }
        return enumValues;
      }
      extract(values, newDef = this._def) {
        return _ZodEnum.create(values, {
          ...this._def,
          ...newDef
        });
      }
      exclude(values, newDef = this._def) {
        return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
          ...this._def,
          ...newDef
        });
      }
    };
    exports.ZodEnum = ZodEnum;
    ZodEnum.create = createZodEnum;
    var ZodNativeEnum = class extends ZodType {
      _parse(input) {
        const nativeEnumValues = util_js_1.util.getValidEnumValues(this._def.values);
        const ctx = this._getOrReturnCtx(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.string && ctx.parsedType !== util_js_1.ZodParsedType.number) {
          const expectedValues = util_js_1.util.objectValues(nativeEnumValues);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            expected: util_js_1.util.joinValues(expectedValues),
            received: ctx.parsedType,
            code: ZodError_js_1.ZodIssueCode.invalid_type
          });
          return parseUtil_js_1.INVALID;
        }
        if (!this._cache) {
          this._cache = new Set(util_js_1.util.getValidEnumValues(this._def.values));
        }
        if (!this._cache.has(input.data)) {
          const expectedValues = util_js_1.util.objectValues(nativeEnumValues);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            received: ctx.data,
            code: ZodError_js_1.ZodIssueCode.invalid_enum_value,
            options: expectedValues
          });
          return parseUtil_js_1.INVALID;
        }
        return (0, parseUtil_js_1.OK)(input.data);
      }
      get enum() {
        return this._def.values;
      }
    };
    exports.ZodNativeEnum = ZodNativeEnum;
    ZodNativeEnum.create = (values, params) => {
      return new ZodNativeEnum({
        values,
        typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
        ...processCreateParams(params)
      });
    };
    var ZodPromise = class extends ZodType {
      unwrap() {
        return this._def.type;
      }
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        if (ctx.parsedType !== util_js_1.ZodParsedType.promise && ctx.common.async === false) {
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.promise,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        const promisified = ctx.parsedType === util_js_1.ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
        return (0, parseUtil_js_1.OK)(promisified.then((data) => {
          return this._def.type.parseAsync(data, {
            path: ctx.path,
            errorMap: ctx.common.contextualErrorMap
          });
        }));
      }
    };
    exports.ZodPromise = ZodPromise;
    ZodPromise.create = (schema2, params) => {
      return new ZodPromise({
        type: schema2,
        typeName: ZodFirstPartyTypeKind.ZodPromise,
        ...processCreateParams(params)
      });
    };
    var ZodEffects = class extends ZodType {
      innerType() {
        return this._def.schema;
      }
      sourceType() {
        return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
      }
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        const effect = this._def.effect || null;
        const checkCtx = {
          addIssue: (arg) => {
            (0, parseUtil_js_1.addIssueToContext)(ctx, arg);
            if (arg.fatal) {
              status.abort();
            } else {
              status.dirty();
            }
          },
          get path() {
            return ctx.path;
          }
        };
        checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
        if (effect.type === "preprocess") {
          const processed = effect.transform(ctx.data, checkCtx);
          if (ctx.common.async) {
            return Promise.resolve(processed).then(async (processed2) => {
              if (status.value === "aborted")
                return parseUtil_js_1.INVALID;
              const result = await this._def.schema._parseAsync({
                data: processed2,
                path: ctx.path,
                parent: ctx
              });
              if (result.status === "aborted")
                return parseUtil_js_1.INVALID;
              if (result.status === "dirty")
                return (0, parseUtil_js_1.DIRTY)(result.value);
              if (status.value === "dirty")
                return (0, parseUtil_js_1.DIRTY)(result.value);
              return result;
            });
          } else {
            if (status.value === "aborted")
              return parseUtil_js_1.INVALID;
            const result = this._def.schema._parseSync({
              data: processed,
              path: ctx.path,
              parent: ctx
            });
            if (result.status === "aborted")
              return parseUtil_js_1.INVALID;
            if (result.status === "dirty")
              return (0, parseUtil_js_1.DIRTY)(result.value);
            if (status.value === "dirty")
              return (0, parseUtil_js_1.DIRTY)(result.value);
            return result;
          }
        }
        if (effect.type === "refinement") {
          const executeRefinement = (acc) => {
            const result = effect.refinement(acc, checkCtx);
            if (ctx.common.async) {
              return Promise.resolve(result);
            }
            if (result instanceof Promise) {
              throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
            }
            return acc;
          };
          if (ctx.common.async === false) {
            const inner = this._def.schema._parseSync({
              data: ctx.data,
              path: ctx.path,
              parent: ctx
            });
            if (inner.status === "aborted")
              return parseUtil_js_1.INVALID;
            if (inner.status === "dirty")
              status.dirty();
            executeRefinement(inner.value);
            return { status: status.value, value: inner.value };
          } else {
            return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
              if (inner.status === "aborted")
                return parseUtil_js_1.INVALID;
              if (inner.status === "dirty")
                status.dirty();
              return executeRefinement(inner.value).then(() => {
                return { status: status.value, value: inner.value };
              });
            });
          }
        }
        if (effect.type === "transform") {
          if (ctx.common.async === false) {
            const base = this._def.schema._parseSync({
              data: ctx.data,
              path: ctx.path,
              parent: ctx
            });
            if (!(0, parseUtil_js_1.isValid)(base))
              return parseUtil_js_1.INVALID;
            const result = effect.transform(base.value, checkCtx);
            if (result instanceof Promise) {
              throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
            }
            return { status: status.value, value: result };
          } else {
            return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
              if (!(0, parseUtil_js_1.isValid)(base))
                return parseUtil_js_1.INVALID;
              return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
                status: status.value,
                value: result
              }));
            });
          }
        }
        util_js_1.util.assertNever(effect);
      }
    };
    exports.ZodEffects = ZodEffects;
    exports.ZodTransformer = ZodEffects;
    ZodEffects.create = (schema2, effect, params) => {
      return new ZodEffects({
        schema: schema2,
        typeName: ZodFirstPartyTypeKind.ZodEffects,
        effect,
        ...processCreateParams(params)
      });
    };
    ZodEffects.createWithPreprocess = (preprocess, schema2, params) => {
      return new ZodEffects({
        schema: schema2,
        effect: { type: "preprocess", transform: preprocess },
        typeName: ZodFirstPartyTypeKind.ZodEffects,
        ...processCreateParams(params)
      });
    };
    var ZodOptional = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType === util_js_1.ZodParsedType.undefined) {
          return (0, parseUtil_js_1.OK)(void 0);
        }
        return this._def.innerType._parse(input);
      }
      unwrap() {
        return this._def.innerType;
      }
    };
    exports.ZodOptional = ZodOptional;
    ZodOptional.create = (type, params) => {
      return new ZodOptional({
        innerType: type,
        typeName: ZodFirstPartyTypeKind.ZodOptional,
        ...processCreateParams(params)
      });
    };
    var ZodNullable = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType === util_js_1.ZodParsedType.null) {
          return (0, parseUtil_js_1.OK)(null);
        }
        return this._def.innerType._parse(input);
      }
      unwrap() {
        return this._def.innerType;
      }
    };
    exports.ZodNullable = ZodNullable;
    ZodNullable.create = (type, params) => {
      return new ZodNullable({
        innerType: type,
        typeName: ZodFirstPartyTypeKind.ZodNullable,
        ...processCreateParams(params)
      });
    };
    var ZodDefault = class extends ZodType {
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        let data = ctx.data;
        if (ctx.parsedType === util_js_1.ZodParsedType.undefined) {
          data = this._def.defaultValue();
        }
        return this._def.innerType._parse({
          data,
          path: ctx.path,
          parent: ctx
        });
      }
      removeDefault() {
        return this._def.innerType;
      }
    };
    exports.ZodDefault = ZodDefault;
    ZodDefault.create = (type, params) => {
      return new ZodDefault({
        innerType: type,
        typeName: ZodFirstPartyTypeKind.ZodDefault,
        defaultValue: typeof params.default === "function" ? params.default : () => params.default,
        ...processCreateParams(params)
      });
    };
    var ZodCatch = class extends ZodType {
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        const newCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          }
        };
        const result = this._def.innerType._parse({
          data: newCtx.data,
          path: newCtx.path,
          parent: {
            ...newCtx
          }
        });
        if ((0, parseUtil_js_1.isAsync)(result)) {
          return result.then((result2) => {
            return {
              status: "valid",
              value: result2.status === "valid" ? result2.value : this._def.catchValue({
                get error() {
                  return new ZodError_js_1.ZodError(newCtx.common.issues);
                },
                input: newCtx.data
              })
            };
          });
        } else {
          return {
            status: "valid",
            value: result.status === "valid" ? result.value : this._def.catchValue({
              get error() {
                return new ZodError_js_1.ZodError(newCtx.common.issues);
              },
              input: newCtx.data
            })
          };
        }
      }
      removeCatch() {
        return this._def.innerType;
      }
    };
    exports.ZodCatch = ZodCatch;
    ZodCatch.create = (type, params) => {
      return new ZodCatch({
        innerType: type,
        typeName: ZodFirstPartyTypeKind.ZodCatch,
        catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
        ...processCreateParams(params)
      });
    };
    var ZodNaN = class extends ZodType {
      _parse(input) {
        const parsedType = this._getType(input);
        if (parsedType !== util_js_1.ZodParsedType.nan) {
          const ctx = this._getOrReturnCtx(input);
          (0, parseUtil_js_1.addIssueToContext)(ctx, {
            code: ZodError_js_1.ZodIssueCode.invalid_type,
            expected: util_js_1.ZodParsedType.nan,
            received: ctx.parsedType
          });
          return parseUtil_js_1.INVALID;
        }
        return { status: "valid", value: input.data };
      }
    };
    exports.ZodNaN = ZodNaN;
    ZodNaN.create = (params) => {
      return new ZodNaN({
        typeName: ZodFirstPartyTypeKind.ZodNaN,
        ...processCreateParams(params)
      });
    };
    exports.BRAND = Symbol("zod_brand");
    var ZodBranded = class extends ZodType {
      _parse(input) {
        const { ctx } = this._processInputParams(input);
        const data = ctx.data;
        return this._def.type._parse({
          data,
          path: ctx.path,
          parent: ctx
        });
      }
      unwrap() {
        return this._def.type;
      }
    };
    exports.ZodBranded = ZodBranded;
    var ZodPipeline = class _ZodPipeline extends ZodType {
      _parse(input) {
        const { status, ctx } = this._processInputParams(input);
        if (ctx.common.async) {
          const handleAsync = async () => {
            const inResult = await this._def.in._parseAsync({
              data: ctx.data,
              path: ctx.path,
              parent: ctx
            });
            if (inResult.status === "aborted")
              return parseUtil_js_1.INVALID;
            if (inResult.status === "dirty") {
              status.dirty();
              return (0, parseUtil_js_1.DIRTY)(inResult.value);
            } else {
              return this._def.out._parseAsync({
                data: inResult.value,
                path: ctx.path,
                parent: ctx
              });
            }
          };
          return handleAsync();
        } else {
          const inResult = this._def.in._parseSync({
            data: ctx.data,
            path: ctx.path,
            parent: ctx
          });
          if (inResult.status === "aborted")
            return parseUtil_js_1.INVALID;
          if (inResult.status === "dirty") {
            status.dirty();
            return {
              status: "dirty",
              value: inResult.value
            };
          } else {
            return this._def.out._parseSync({
              data: inResult.value,
              path: ctx.path,
              parent: ctx
            });
          }
        }
      }
      static create(a, b) {
        return new _ZodPipeline({
          in: a,
          out: b,
          typeName: ZodFirstPartyTypeKind.ZodPipeline
        });
      }
    };
    exports.ZodPipeline = ZodPipeline;
    var ZodReadonly = class extends ZodType {
      _parse(input) {
        const result = this._def.innerType._parse(input);
        const freeze = (data) => {
          if ((0, parseUtil_js_1.isValid)(data)) {
            data.value = Object.freeze(data.value);
          }
          return data;
        };
        return (0, parseUtil_js_1.isAsync)(result) ? result.then((data) => freeze(data)) : freeze(result);
      }
      unwrap() {
        return this._def.innerType;
      }
    };
    exports.ZodReadonly = ZodReadonly;
    ZodReadonly.create = (type, params) => {
      return new ZodReadonly({
        innerType: type,
        typeName: ZodFirstPartyTypeKind.ZodReadonly,
        ...processCreateParams(params)
      });
    };
    function cleanParams(params, data) {
      const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
      const p2 = typeof p === "string" ? { message: p } : p;
      return p2;
    }
    function custom(check2, _params = {}, fatal) {
      if (check2)
        return ZodAny.create().superRefine((data, ctx) => {
          const r = check2(data);
          if (r instanceof Promise) {
            return r.then((r2) => {
              if (!r2) {
                const params = cleanParams(_params, data);
                const _fatal = params.fatal ?? fatal ?? true;
                ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
              }
            });
          }
          if (!r) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
          return;
        });
      return ZodAny.create();
    }
    exports.late = {
      object: ZodObject.lazycreate
    };
    var ZodFirstPartyTypeKind;
    (function(ZodFirstPartyTypeKind2) {
      ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
      ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
      ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
      ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
      ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
      ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
      ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
      ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
      ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
      ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
      ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
      ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
      ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
      ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
      ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
      ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
      ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
      ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
      ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
      ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
      ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
      ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
      ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
      ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
      ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
      ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
      ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
      ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
      ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
      ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
      ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
      ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
      ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
      ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
      ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
      ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
    })(ZodFirstPartyTypeKind || (exports.ZodFirstPartyTypeKind = ZodFirstPartyTypeKind = {}));
    var instanceOfType = (cls, params = {
      message: `Input not instance of ${cls.name}`
    }) => custom((data) => data instanceof cls, params);
    exports.instanceof = instanceOfType;
    var stringType = ZodString.create;
    exports.string = stringType;
    var numberType = ZodNumber.create;
    exports.number = numberType;
    var nanType = ZodNaN.create;
    exports.nan = nanType;
    var bigIntType = ZodBigInt.create;
    exports.bigint = bigIntType;
    var booleanType = ZodBoolean.create;
    exports.boolean = booleanType;
    var dateType = ZodDate.create;
    exports.date = dateType;
    var symbolType = ZodSymbol.create;
    exports.symbol = symbolType;
    var undefinedType = ZodUndefined.create;
    exports.undefined = undefinedType;
    var nullType = ZodNull.create;
    exports.null = nullType;
    var anyType = ZodAny.create;
    exports.any = anyType;
    var unknownType = ZodUnknown.create;
    exports.unknown = unknownType;
    var neverType = ZodNever.create;
    exports.never = neverType;
    var voidType = ZodVoid.create;
    exports.void = voidType;
    var arrayType = ZodArray.create;
    exports.array = arrayType;
    var objectType = ZodObject.create;
    exports.object = objectType;
    var strictObjectType = ZodObject.strictCreate;
    exports.strictObject = strictObjectType;
    var unionType = ZodUnion.create;
    exports.union = unionType;
    var discriminatedUnionType = ZodDiscriminatedUnion.create;
    exports.discriminatedUnion = discriminatedUnionType;
    var intersectionType = ZodIntersection.create;
    exports.intersection = intersectionType;
    var tupleType = ZodTuple.create;
    exports.tuple = tupleType;
    var recordType = ZodRecord.create;
    exports.record = recordType;
    var mapType = ZodMap.create;
    exports.map = mapType;
    var setType = ZodSet.create;
    exports.set = setType;
    var functionType = ZodFunction.create;
    exports.function = functionType;
    var lazyType = ZodLazy.create;
    exports.lazy = lazyType;
    var literalType = ZodLiteral.create;
    exports.literal = literalType;
    var enumType = ZodEnum.create;
    exports.enum = enumType;
    var nativeEnumType = ZodNativeEnum.create;
    exports.nativeEnum = nativeEnumType;
    var promiseType = ZodPromise.create;
    exports.promise = promiseType;
    var effectsType = ZodEffects.create;
    exports.effect = effectsType;
    exports.transformer = effectsType;
    var optionalType = ZodOptional.create;
    exports.optional = optionalType;
    var nullableType = ZodNullable.create;
    exports.nullable = nullableType;
    var preprocessType = ZodEffects.createWithPreprocess;
    exports.preprocess = preprocessType;
    var pipelineType = ZodPipeline.create;
    exports.pipeline = pipelineType;
    var ostring = () => stringType().optional();
    exports.ostring = ostring;
    var onumber = () => numberType().optional();
    exports.onumber = onumber;
    var oboolean = () => booleanType().optional();
    exports.oboolean = oboolean;
    exports.coerce = {
      string: ((arg) => ZodString.create({ ...arg, coerce: true })),
      number: ((arg) => ZodNumber.create({ ...arg, coerce: true })),
      boolean: ((arg) => ZodBoolean.create({
        ...arg,
        coerce: true
      })),
      bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: true })),
      date: ((arg) => ZodDate.create({ ...arg, coerce: true }))
    };
    exports.NEVER = parseUtil_js_1.INVALID;
  }
});

// ../../client/node_modules/zod/v3/external.cjs
var require_external = __commonJS({
  "../../client/node_modules/zod/v3/external.cjs"(exports) {
    "use strict";
    var __createBinding = exports && exports.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __exportStar = exports && exports.__exportStar || function(m, exports2) {
      for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports2, p)) __createBinding(exports2, m, p);
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    __exportStar(require_errors(), exports);
    __exportStar(require_parseUtil(), exports);
    __exportStar(require_typeAliases(), exports);
    __exportStar(require_util(), exports);
    __exportStar(require_types(), exports);
    __exportStar(require_ZodError(), exports);
  }
});

// ../../client/node_modules/zod/index.cjs
var require_zod = __commonJS({
  "../../client/node_modules/zod/index.cjs"(exports) {
    "use strict";
    var __createBinding = exports && exports.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __setModuleDefault = exports && exports.__setModuleDefault || (Object.create ? (function(o, v) {
      Object.defineProperty(o, "default", { enumerable: true, value: v });
    }) : function(o, v) {
      o["default"] = v;
    });
    var __importStar = exports && exports.__importStar || function(mod) {
      if (mod && mod.__esModule) return mod;
      var result = {};
      if (mod != null) {
        for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
      }
      __setModuleDefault(result, mod);
      return result;
    };
    var __exportStar = exports && exports.__exportStar || function(m, exports2) {
      for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports2, p)) __createBinding(exports2, m, p);
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.z = void 0;
    var z2 = __importStar(require_external());
    exports.z = z2;
    __exportStar(require_external(), exports);
    exports.default = z2;
  }
});

// runner.ts
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import * as ws from "../../client/src-tauri/sidecars/hyperframes-renderer/lib/workspace.mjs";
import * as cli from "../../client/src-tauri/sidecars/hyperframes-renderer/lib/cli.mjs";
import { scanFrames } from "../../client/src-tauri/sidecars/hyperframes-renderer/lib/frame-scan.mjs";

// ../../client/src/ai-video/director/production.ts
var defaults = {
  style: "auto",
  voice: "off",
  speed: 1,
  volume: 1,
  pronunciation: ""
};
var voiceAsset = /^assets\/voice\/[a-f0-9]{64}\.wav$/;
function arrange(plan, settings, files, lockTiming = false) {
  const beats = plan.beats.map((b) => ({ ...b }));
  if (!beats.length || beats.some(
    (b) => !b.what.trim() || !Number.isFinite(b.seconds) || b.seconds < 0.5 || b.seconds > 300
  ))
    throw Error("Each scene needs a description and a duration from 0.5 to 300 seconds.");
  const total = beats.reduce((sum, b) => sum + b.seconds, 0);
  if (total > 3600) throw Error("Keep the plan within one hour.");
  const cues = [];
  if (settings.voice !== "off") {
    if (files.some(
      (f) => f && (!Number.isFinite(f.duration) || f.duration <= 0 || !voiceAsset.test(f.src))
    ))
      throw Error("Invalid voice clip.");
    if (settings.voice !== "upload" && beats.some((b, i) => !!b.narration?.trim() !== !!files[i]))
      throw Error("A voice line is missing. Regenerate narration.");
    if (!files.some(Boolean)) throw Error("Add voiceover lines or turn narration off.");
    if (settings.voice === "upload") {
      const f = files[0];
      if (f.duration > total)
        throw Error(
          "Your recording needs " + Math.ceil(f.duration) + " seconds. Extend the storyboard first."
        );
      cues.push({ src: f.src, duration: f.duration, start: 0, text: "" });
    } else {
      const min = beats.map(
        (_, i) => files[i] ? Math.ceil((files[i].duration + 0.16) * 30) / 30 : 0.5
      );
      const wanted = beats.map((b) => b.seconds);
      const short = min.reduce((n, t, i) => n + Math.max(0, t - wanted[i]), 0);
      const spare = min.reduce((n, t, i) => n + Math.max(0, wanted[i] - t), 0);
      if (lockTiming && short > 1e-6)
        throw Error("A line is longer than its scene. Shorten it or raise the speed.");
      if (short > spare + 1e-6)
        throw Error(
          "Narration needs " + Math.ceil(total + short - spare) + " seconds. Shorten the script or extend the plan."
        );
      let at = 0;
      for (const [i, b] of beats.entries()) {
        const file = files[i];
        b.seconds = min[i] + Math.max(0, wanted[i] - min[i]) * (spare > 0 ? 1 - short / spare : 0);
        if (file)
          cues.push({
            start: at + 0.06,
            duration: file.duration,
            src: file.src,
            text: b.narration?.trim() || ""
          });
        at += b.seconds;
      }
    }
  }
  return { ...plan, seconds: total, beats, settings: { ...settings }, cues };
}
function publicBrief(board) {
  const { settings, cues, ...plan } = board;
  return {
    ...plan,
    beats: plan.beats.map(({ narration, ...beat }) => beat),
    style: settings.style,
    narration: cues.map(({ start, duration, text: text2 }) => ({ start, duration, text: text2 }))
  };
}
function voiceIssues(doc) {
  const board = doc.storyboard;
  if (!board) return [];
  if (!Array.isArray(board.cues) || !Number.isFinite(board.settings?.volume) || board.settings.volume < 0 || board.settings.volume > 1.5)
    return ["Invalid voice settings."];
  const duration = doc.shots.reduce((sum, s) => sum + s.duration, 0);
  const issues = [];
  let end = 0;
  for (const cue of board.cues) {
    if (!voiceAsset.test(cue.src) || !Number.isFinite(cue.start) || !Number.isFinite(cue.duration) || cue.start < end - 1e-6 || cue.duration <= 0)
      issues.push("Invalid or overlapping voice clips.");
    end = cue.start + cue.duration;
  }
  if (end > duration + 1e-3)
    issues.push(
      "The cut ends before the voiceover. Allow at least " + end.toFixed(2) + " seconds or shorten the script."
    );
  return issues;
}
function duckPoints(cues, length, volume, fade) {
  const points = [];
  const add = (t, v) => {
    const time = Math.max(0, Math.min(length, t));
    const last = points[points.length - 1];
    const p = { t: Math.round(time * 1e3) / 1e3, v };
    if (last?.t === p.t) last.v = Math.min(last.v, v);
    else points.push(p);
  };
  add(0, volume);
  let end = -1;
  for (const cue of cues) {
    if (cue.start >= length - fade) break;
    if (cue.start - end > 0.5) {
      if (end >= 0) add(end + 0.28, volume);
      add(cue.start - 0.16, volume);
    }
    add(cue.start, volume * 0.22);
    end = Math.min(cue.start + cue.duration, length - fade);
    add(end, volume * 0.22);
  }
  if (end < length - fade - 0.28) {
    if (end >= 0) add(end + 0.28, volume);
    add(length - fade, volume);
  }
  add(length, 0);
  return points;
}

// ../../client/src/ai-video/types.ts
var SHOT_MOVES = [
  "none",
  "push-in",
  "pull-out",
  "pan-left",
  "pan-right",
  "punch",
  "shake"
];
var SHOT_TRANSITIONS = ["cut", "flash", "dip", "dissolve"];
var OVERLAY_LANES = ["graphics", "text", "captions", "sponsor"];
var SHOT_FITS = ["cover", "contain-blur"];
var CAMERA_EASES = ["smooth", "snap", "linear"];
var MARK_TYPES = ["highlight", "click", "callout", "cursor"];

// ../../client/src/ai-video/director/validate.ts
var ALLOWED_FPS = [24, 25, 30, 50, 60];
var COMPOSITION_PATH = /^compositions\/[A-Za-z0-9_-]{1,64}\.html$/;
var MEDIA_REF = /^media:([A-Za-z0-9_-]{1,40})$/;
var ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;
var MIN_SECONDS = 0.1;
var SOURCE_TOLERANCE = 0.05;
var MAX_CAMERA_KEYS = 24;
var MAX_MARKS = 40;
var HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
var MAX_ALTERNATES = 3;
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isNumber = (value) => typeof value === "number" && Number.isFinite(value);
var clamp = (value, min, max) => Math.min(max, Math.max(min, value));
var round3 = (value) => Math.round(value * 1e3) / 1e3;
function documentDuration(document) {
  return round3(document.shots.reduce((sum, shot) => sum + shot.duration, 0));
}
function fitsSource(media, sourceIn, span) {
  if (!media || media.kind === "audio") return false;
  if (media.kind === "photo") return true;
  return sourceIn >= 0 && sourceIn + span <= media.duration + SOURCE_TOLERANCE;
}
function validateDocument(input, context) {
  const errors = [];
  const warnings = [];
  const raw = isObject(input) ? input : {};
  if (!isObject(input)) errors.push("The document must be an object.");
  const format = validateFormat(raw.format, errors);
  const snap = (seconds) => Math.round(seconds * format.fps) / format.fps;
  const media = new Map(context.media.map((item) => [item.id, item]));
  const files = new Set(context.files);
  const ids = /* @__PURE__ */ new Set();
  const compositions = {
    files,
    media,
    requireFiles: context.requireFiles,
    errors,
    warnings
  };
  const claimId = (id, where) => {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) {
      errors.push(`${where}: id must be 1-40 letters, digits, - or _.`);
      return String(id ?? "");
    }
    if (ids.has(id)) errors.push(`${where}: id "${id}" is used more than once.`);
    ids.add(id);
    return id;
  };
  const rawShots = Array.isArray(raw.shots) ? raw.shots : [];
  if (rawShots.length === 0) errors.push("The document needs at least one shot.");
  const shots = rawShots.map((value, index) => {
    const shot = isObject(value) ? value : {};
    const where = `shots[${index}]`;
    const id = claimId(shot.id, where);
    const label = `${where} (${id})`;
    const duration = isNumber(shot.duration) ? snap(shot.duration) : 0;
    if (duration < MIN_SECONDS)
      errors.push(`${label}: duration must be at least ${MIN_SECONDS} s.`);
    let scene = null;
    let item;
    if (shot.scene !== void 0 && shot.scene !== null) {
      if (shot.mediaId !== void 0 && shot.mediaId !== null)
        errors.push(`${label}: a shot has either a mediaId or a scene, not both.`);
      scene = validateScene(shot.scene, label, compositions);
    } else {
      item = typeof shot.mediaId === "string" ? media.get(shot.mediaId) : void 0;
      if (!item || item.kind === "audio")
        errors.push(
          `${label}: mediaId must be one of the user's videos or photos, or use a scene.`
        );
    }
    const stillFrame = !!scene || item?.kind === "photo";
    const speed = stillFrame ? 1 : isNumber(shot.speed) ? shot.speed : 1;
    if (speed < 0.25 || speed > 4) errors.push(`${label}: speed must be between 0.25 and 4.`);
    const sourceIn = stillFrame ? 0 : isNumber(shot.sourceIn) ? round3(shot.sourceIn) : -1;
    if (item && !stillFrame && !fitsSource(item, sourceIn, duration * speed)) {
      errors.push(
        `${label}: needs ${round3(duration * speed)} s of source from ${sourceIn} s, but ${item.name} is ${round3(item.duration)} s long.`
      );
    }
    const move = SHOT_MOVES.includes(shot.move) ? shot.move : "none";
    if (shot.move !== void 0 && move !== shot.move)
      errors.push(`${label}: move must be one of ${SHOT_MOVES.join(", ")}.`);
    let transitionIn = SHOT_TRANSITIONS.includes(shot.transitionIn) ? shot.transitionIn : "cut";
    if (shot.transitionIn !== void 0 && transitionIn !== shot.transitionIn) {
      errors.push(`${label}: transitionIn must be one of ${SHOT_TRANSITIONS.join(", ")}.`);
    }
    if (index === 0) transitionIn = "cut";
    let refShot = null;
    if (isNumber(shot.refShot)) {
      if (Number.isInteger(shot.refShot) && shot.refShot >= 0 && shot.refShot < context.exampleShots)
        refShot = shot.refShot;
      else if (context.exampleShots === 0)
        errors.push(`${label}: refShot must be null; there is no example.`);
      else
        errors.push(
          `${label}: refShot must be an example shot index from 0 to ${context.exampleShots - 1}, or null.`
        );
    }
    const alternates = scene ? [] : validateAlternates(shot.alternates, duration, speed, media, label, warnings);
    let framing;
    if (shot.framing !== void 0 && shot.framing !== null) {
      const value2 = isObject(shot.framing) ? shot.framing : {};
      if (scene || !isNumber(value2.x) || !isNumber(value2.y) || !isNumber(value2.zoom) || value2.x < 0 || value2.x > 1 || value2.y < 0 || value2.y > 1 || value2.zoom < 1 || value2.zoom > 4) {
        errors.push(`${label}: framing needs x and y from 0 to 1 and zoom from 1 to 4 on footage.`);
      } else {
        framing = { x: value2.x, y: value2.y, zoom: value2.zoom };
      }
    }
    let fit;
    if (shot.fit !== void 0 && shot.fit !== null && shot.fit !== "cover") {
      if (!SHOT_FITS.includes(shot.fit) || scene) {
        errors.push(`${label}: fit must be "cover" or "contain-blur", on footage only.`);
      } else if (framing) {
        errors.push(`${label}: use either framing (crop in) or fit "contain-blur" (show the whole clip), not both.`);
      } else {
        fit = shot.fit;
      }
    }
    let camera;
    if (shot.camera !== void 0 && shot.camera !== null) {
      const keys = Array.isArray(shot.camera) ? shot.camera : [];
      const parsed = keys.slice(0, MAX_CAMERA_KEYS).map((value2) => {
        const key = isObject(value2) ? value2 : {};
        const ok = isNumber(key.at) && isNumber(key.x) && isNumber(key.y) && isNumber(key.zoom) && key.at >= 0 && key.at <= duration + 1e-6 && key.x >= 0 && key.x <= 1 && key.y >= 0 && key.y <= 1 && key.zoom >= 1 && key.zoom <= 4;
        const ease = CAMERA_EASES.includes(key.ease) ? key.ease : void 0;
        return ok ? { at: round3(key.at), x: key.x, y: key.y, zoom: key.zoom, ...ease && ease !== "smooth" && { ease } } : null;
      });
      if (scene) errors.push(`${label}: camera moves are for footage; animate a scene inside its composition.`);
      else if (!keys.length || keys.length > MAX_CAMERA_KEYS || parsed.some((key) => !key))
        errors.push(`${label}: camera needs 1 to ${MAX_CAMERA_KEYS} keys, each with at (0 to the shot's ${duration} s), x and y from 0 to 1 and zoom from 1 to 4.`);
      else if (parsed.some((key, i) => i > 0 && key.at <= parsed[i - 1].at))
        errors.push(`${label}: camera keys must be in time order with increasing at.`);
      else if (framing) errors.push(`${label}: use either framing (a still crop) or camera (an animated one), not both.`);
      else if (["push-in", "pull-out", "pan-left", "pan-right"].includes(move))
        errors.push(`${label}: camera replaces move "${move}"; set move to "none" (punch and shake still work with it).`);
      else camera = parsed;
    }
    let marks;
    if (shot.marks !== void 0 && shot.marks !== null) {
      const list = Array.isArray(shot.marks) ? shot.marks : [];
      if (scene) errors.push(`${label}: marks are for footage; draw on a scene inside its composition.`);
      else if (!list.length || list.length > MAX_MARKS) errors.push(`${label}: marks needs 1 to ${MAX_MARKS} marks.`);
      else {
        const valid = [];
        list.forEach((value2, index2) => {
          const problem = validateMark(value2, duration);
          if (typeof problem === "string") errors.push(`${label} marks[${index2}]: ${problem}`);
          else valid.push(problem);
        });
        if (valid.length === list.length) marks = valid;
      }
    }
    let creatorLayout;
    if (shot.creatorLayout != null) {
      const layout = isObject(shot.creatorLayout) ? shot.creatorLayout : {};
      const validRegion = (region) => isObject(region) && ["x", "y", "width", "height"].every((key) => isNumber(region[key])) && region.x >= 0 && region.y >= 0 && region.width > 0 && region.height > 0 && region.x + region.width <= 1.000001 && region.y + region.height <= 1.000001;
      if (scene || format.width >= format.height || layout.top !== void 0 && !validRegion(layout.top) || !validRegion(layout.speaker) || framing || fit || camera || marks || move !== "none") {
        errors.push(`${label}: creatorLayout requires a measured speaker rectangle and optional top rectangle (x/y/width/height within 0\u20131) on vertical footage, without framing or camera moves.`);
      } else {
        creatorLayout = layout;
      }
    }
    return {
      id,
      mediaId: scene ? null : typeof shot.mediaId === "string" ? shot.mediaId : "",
      scene,
      sourceIn: Math.max(0, sourceIn),
      duration,
      speed,
      move,
      transitionIn,
      refShot,
      description: typeof shot.description === "string" ? shot.description.slice(0, 200) : "",
      alternates,
      ...framing && { framing },
      ...fit && { fit },
      ...camera && { camera },
      ...marks && { marks },
      ...creatorLayout && { creatorLayout }
    };
  });
  const total = documentDuration({ shots });
  if (total > context.maxSeconds + 0.5 / format.fps) {
    errors.push(`The video is ${total} s long; the limit is ${context.maxSeconds} s.`);
  }
  const style = validateStyle(raw.style, errors);
  const music = validateMusic(raw.music, media, total, errors, warnings);
  const clipAudio = isNumber(raw.clipAudio) ? clamp(raw.clipAudio, 0, 1) : music ? 0 : 1;
  const overlays = (Array.isArray(raw.overlays) ? raw.overlays : []).map(
    (value, index) => validateOverlay(value, index, { claimId, snap, epsilon: 0.5 / format.fps, total, compositions })
  );
  checkLaneOverlaps(overlays, format.fps, errors);
  return {
    document: {
      title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 120) : "Untitled video",
      format,
      ...style && { style },
      music,
      clipAudio,
      shots,
      overlays,
      ...Number.isInteger(raw.creatorSkillEditorialVersion) && raw.creatorSkillEditorialVersion > 0 ? { creatorSkillEditorialVersion: raw.creatorSkillEditorialVersion } : {}
    },
    errors,
    warnings
  };
}
function validateFormat(value, errors) {
  const format = isObject(value) ? value : {};
  const width = isNumber(format.width) ? Math.round(format.width) : 0;
  const height = isNumber(format.height) ? Math.round(format.height) : 0;
  const fps = isNumber(format.fps) ? Math.round(format.fps) : 0;
  const sizeOk = (size) => size >= 240 && size <= 3840 && size % 2 === 0;
  if (!sizeOk(width) || !sizeOk(height))
    errors.push("format.width and format.height must be even numbers from 240 to 3840.");
  if (!ALLOWED_FPS.includes(fps))
    errors.push(`format.fps must be one of ${ALLOWED_FPS.join(", ")}.`);
  return {
    width: sizeOk(width) ? width : 1920,
    height: sizeOk(height) ? height : 1080,
    fps: ALLOWED_FPS.includes(fps) ? fps : 30
  };
}
function validateAlternates(value, duration, speed, media, label, warnings) {
  if (!Array.isArray(value)) return [];
  const alternates = [];
  for (const entry of value) {
    if (!isObject(entry) || typeof entry.mediaId !== "string") continue;
    const item = media.get(entry.mediaId);
    const sourceIn = item?.kind === "photo" ? 0 : isNumber(entry.sourceIn) ? round3(entry.sourceIn) : -1;
    if (!fitsSource(item, sourceIn, item?.kind === "photo" ? 0 : duration * speed)) {
      warnings.push(`${label}: dropped an alternate that doesn't fit the shot's length.`);
      continue;
    }
    if (alternates.length < MAX_ALTERNATES) {
      alternates.push({
        mediaId: entry.mediaId,
        sourceIn,
        description: typeof entry.description === "string" ? entry.description.slice(0, 200) : ""
      });
    }
  }
  return alternates;
}
function validateMusic(value, media, total, errors, warnings) {
  if (value === null || value === void 0) return null;
  if (!isObject(value)) {
    errors.push("music must be an object or null.");
    return null;
  }
  const item = typeof value.mediaId === "string" ? media.get(value.mediaId) : void 0;
  if (!item || item.kind !== "audio") {
    errors.push("music.mediaId must be one of the user's songs.");
    return null;
  }
  const start = isNumber(value.start) ? round3(value.start) : 0;
  if (start < 0 || start >= item.duration)
    errors.push(`music.start must be within the song (0-${round3(item.duration)} s).`);
  if (start + total > item.duration + SOURCE_TOLERANCE) {
    warnings.push(`The song ends at ${round3(item.duration - start)} s, before the video does.`);
  }
  return {
    mediaId: item.id,
    start: Math.max(0, start),
    volume: isNumber(value.volume) ? clamp(value.volume, 0, 1) : 1
  };
}
function validatePlacement(composition, variables, label, context) {
  const { errors, warnings } = context;
  const path2 = typeof composition === "string" ? composition : "";
  if (!COMPOSITION_PATH.test(path2)) {
    errors.push(`${label}: composition must be compositions/<name>.html.`);
  } else if (!context.files.has(path2)) {
    if (context.requireFiles) errors.push(`${label}: ${path2} doesn't exist.`);
    else warnings.push(`${label}: ${path2} hasn't been written yet.`);
  }
  const values = {};
  if (isObject(variables)) {
    for (const [key, entry] of Object.entries(variables)) {
      if (typeof entry !== "string" && typeof entry !== "number" && typeof entry !== "boolean") {
        errors.push(`${label}: variable "${key}" must be a string, number or boolean.`);
        continue;
      }
      const ref = typeof entry === "string" ? MEDIA_REF.exec(entry) : null;
      if (ref && context.media.get(ref[1])?.kind !== "photo")
        errors.push(`${label}: variable "${key}" must name one of the user's photos (media:<id>).`);
      values[key] = entry;
    }
  }
  return { composition: path2, variables: values };
}
function validateScene(value, label, context) {
  const scene = isObject(value) ? value : {};
  if (!isObject(value)) context.errors.push(`${label}: scene must be an object.`);
  const placement = validatePlacement(scene.composition, scene.variables, label, context);
  const text2 = placement.variables.text;
  if (text2 !== void 0 && (typeof text2 !== "string" || !text2.trim()))
    context.errors.push(`${label}: a scene's "text" variable must be non-empty words.`);
  const sceneLabel = typeof scene.label === "string" && scene.label.trim() ? scene.label.trim().slice(0, 120) : typeof text2 === "string" ? text2 : "";
  if (!sceneLabel) context.warnings.push(`${label}: add a short scene label for the timeline.`);
  return { ...placement, label: sceneLabel };
}
function validateOverlay(value, index, context) {
  const { errors, warnings } = context.compositions;
  const overlay = isObject(value) ? value : {};
  const where = `overlays[${index}]`;
  const id = context.claimId(overlay.id, where);
  const label = `${where} (${id})`;
  const lane = OVERLAY_LANES.includes(overlay.lane) ? overlay.lane : "graphics";
  if (lane !== overlay.lane) errors.push(`${label}: lane must be graphics, text, captions, or sponsor.`);
  const start = isNumber(overlay.start) ? context.snap(overlay.start) : -1;
  let duration = isNumber(overlay.duration) ? context.snap(overlay.duration) : 0;
  if (start < 0) errors.push(`${label}: start must be 0 or later.`);
  if (duration < MIN_SECONDS) errors.push(`${label}: duration must be at least ${MIN_SECONDS} s.`);
  const overrun = start + duration - context.total;
  if (overrun > context.epsilon)
    errors.push(
      `${label}: ends at ${round3(start + duration)} s, after the video ends at ${context.total} s.`
    );
  else if (overrun > 0) duration = round3(context.total - start);
  const { composition, variables } = validatePlacement(
    overlay.composition,
    overlay.variables,
    label,
    context.compositions
  );
  let overlayLabel = typeof overlay.label === "string" ? overlay.label.trim().slice(0, 120) : "";
  if (lane === "text") {
    if (typeof variables.text !== "string" || !variables.text.trim())
      errors.push(`${label}: text overlays need a non-empty "text" variable.`);
    else overlayLabel = variables.text;
  }
  if (!overlayLabel) warnings.push(`${label}: add a short label for the timeline.`);
  return {
    id,
    lane,
    start: Math.max(0, start),
    duration,
    label: overlayLabel,
    composition,
    variables
  };
}
function checkLaneOverlaps(overlays, fps, errors) {
  const epsilon = 0.5 / fps;
  for (const lane of OVERLAY_LANES) {
    const sorted = overlays.filter((overlay) => overlay.lane === lane).sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const previous = sorted[i - 1];
      if (sorted[i].start < previous.start + previous.duration - epsilon) {
        errors.push(`Overlays ${previous.id} and ${sorted[i].id} overlap on the ${lane} lane.`);
      }
    }
  }
}
var unit = (value) => isNumber(value) && value >= 0 && value <= 1;
function validateMark(value, shotDuration) {
  if (!isObject(value)) return "must be an object.";
  const type = MARK_TYPES.includes(value.type) ? value.type : null;
  if (!type) return `type must be one of ${MARK_TYPES.join(", ")}.`;
  if (!isNumber(value.at) || value.at < 0 || value.at >= shotDuration)
    return `at must be from 0 to under the shot's ${shotDuration} s.`;
  const at = round3(value.at);
  const duration = isNumber(value.duration) && value.duration > 0 ? round3(Math.min(value.duration, shotDuration - at)) : NaN;
  if (!(duration > 0)) return "duration must be more than 0 s.";
  const color = typeof value.color === "string" && HEX_COLOR.test(value.color) ? value.color : void 0;
  if (value.color !== void 0 && !color) return "color must be #rrggbb.";
  const mark = { type, at, duration, x: 0, y: 0, ...color && { color } };
  if (type === "cursor") {
    const path2 = Array.isArray(value.path) ? value.path : [];
    const points = path2.map((point) => isObject(point) && isNumber(point.at) && unit(point.x) && unit(point.y) ? { at: round3(point.at), x: point.x, y: point.y } : null);
    if (points.length < 2 || points.length > 60 || points.some((point) => !point))
      return "a cursor needs a path of 2 to 60 points, each with at (shot seconds) and x, y from 0 to 1.";
    if (points.some((point, i) => i > 0 && point.at <= points[i - 1].at)) return "cursor path points must be in time order.";
    const clicks = Array.isArray(value.clicks) ? value.clicks.filter(isNumber).map(round3) : [];
    return { ...mark, x: points[0].x, y: points[0].y, path: points, ...clicks.length && { clicks } };
  }
  if (!unit(value.x) || !unit(value.y)) return "x and y must be from 0 to 1 (fractions of the clip frame).";
  mark.x = value.x;
  mark.y = value.y;
  if (type === "highlight") {
    if (!isNumber(value.w) || !isNumber(value.h) || value.w <= 0 || value.h <= 0 || value.x + value.w > 1.001 || value.y + value.h > 1.001)
      return "a highlight needs w and h so the box stays inside the clip (x + w and y + h up to 1).";
    return { ...mark, w: value.w, h: value.h, ...value.dim === true && { dim: true } };
  }
  if (type === "callout") {
    const text2 = typeof value.text === "string" ? value.text.trim() : "";
    if (!text2 || text2.length > 60) return "a callout needs text of 1 to 60 characters.";
    const side = ["top", "bottom", "left", "right"].includes(value.side) ? value.side : "top";
    return { ...mark, text: text2, side };
  }
  return mark;
}
var STYLE_COLORS = ["bg", "surface", "text", "muted", "accent", "accent2"];
var STYLE_FONTS = ["Bebas Neue", "Montserrat", "Roboto", "Roboto Condensed", "Roboto SemiCondensed"];
function validateStyle(value, errors) {
  if (value === void 0 || value === null) return void 0;
  if (!isObject(value)) {
    errors.push("style must be an object.");
    return void 0;
  }
  const style = {};
  if (value.palette !== void 0) {
    const palette = isObject(value.palette) ? value.palette : {};
    const kept = {};
    for (const [name, color] of Object.entries(palette)) {
      if (!STYLE_COLORS.includes(name)) errors.push(`style.palette.${name}: use ${STYLE_COLORS.join(", ")}.`);
      else if (typeof color !== "string" || !HEX_COLOR.test(color)) errors.push(`style.palette.${name} must be #rrggbb.`);
      else kept[name] = color;
    }
    if (Object.keys(kept).length) style.palette = kept;
  }
  for (const key of ["display", "body"]) {
    if (value[key] === void 0) continue;
    if (typeof value[key] === "string" && STYLE_FONTS.includes(value[key])) style[key] = value[key];
    else errors.push(`style.${key} must be one of ${STYLE_FONTS.join(", ")}.`);
  }
  if (value.radius !== void 0) {
    if (isNumber(value.radius) && value.radius >= 0 && value.radius <= 64) style.radius = Math.round(value.radius);
    else errors.push("style.radius must be 0\u201364 (px).");
  }
  if (value.motion !== void 0) {
    if (["snappy", "smooth", "bouncy"].includes(value.motion)) style.motion = value.motion;
    else errors.push("style.motion must be snappy, smooth or bouncy.");
  }
  return Object.keys(style).length ? style : void 0;
}

// ../../client/src/ai-video/compiler/kit.ts
var DEFAULT_STYLE = {
  palette: {
    bg: "#0B0C10",
    surface: "#17181F",
    text: "#FFFFFF",
    muted: "#A3A7B5",
    accent: "#5B8CFF",
    accent2: "#FF5FA2"
  },
  display: "Montserrat",
  body: "Montserrat",
  radius: 18,
  motion: "snappy"
};
function resolvedStyle(style) {
  return {
    ...DEFAULT_STYLE,
    ...style,
    palette: { ...DEFAULT_STYLE.palette, ...style?.palette }
  };
}
function kitCss(style) {
  const s = resolvedStyle(style);
  const vars = [
    ...Object.entries(s.palette).map(([name, value]) => `--kit-${name}: ${value};`),
    `--kit-display: "${s.display}", "Montserrat", sans-serif;`,
    `--kit-body: "${s.body}", "Montserrat", sans-serif;`,
    `--kit-radius: ${s.radius}px;`
  ];
  return `:root { ${vars.join(" ")} }`;
}
function kitScript(style) {
  const motion = resolvedStyle(style).motion;
  return `window.kit = (() => {
  const EASES = {
    snappy: { out: "power4.out", in: "power3.in", inOut: "power3.inOut", pop: "back.out(1.4)" },
    smooth: { out: "power2.out", in: "power2.in", inOut: "sine.inOut", pop: "power2.out" },
    bouncy: { out: "back.out(1.7)", in: "back.in(1.4)", inOut: "power2.inOut", pop: "elastic.out(1, 0.55)" },
  };
  const ease = EASES[${JSON.stringify(motion)}];
  const all = (t) => (typeof t === "string" ? Array.from(document.querySelectorAll(t)) : Array.isArray(t) ? t : [t]);
  const split = (el, unit) => {
    const text = el.textContent;
    el.textContent = "";
    const parts = unit === "letters" ? Array.from(text) : text.split(/(\\s+)/);
    return parts.filter((p) => p.length).map((part) => {
      if (/^\\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); return null; }
      const span = document.createElement("span");
      span.style.display = "inline-block";
      span.textContent = part === " " ? "\\u00a0" : part;
      el.appendChild(span);
      return span;
    }).filter(Boolean);
  };
  return {
    ease,
    /** A CSS variable's value, e.g. kit.v("accent"). */
    v: (name) => getComputedStyle(document.documentElement).getPropertyValue("--kit-" + name).trim(),
    letters: (el) => split(el, "letters"),
    words: (el) => split(el, "words"),
    /** Fade up into place; targets stagger by \`stagger\` s. */
    rise: (tl, targets, at, { y = 40, duration = 0.5, stagger = 0.08 } = {}) =>
      tl.fromTo(all(targets), { opacity: 0, y }, { opacity: 1, y: 0, duration, stagger, ease: ease.out, immediateRender: false }, at),
    /** Scale in from small with a little overshoot. */
    pop: (tl, targets, at, { from = 0.6, duration = 0.45, stagger = 0.06 } = {}) =>
      tl.fromTo(all(targets), { opacity: 0, scale: from }, { opacity: 1, scale: 1, duration, stagger, ease: ease.pop, immediateRender: false }, at),
    /** Reveal with a moving edge (clip-path); from "left", "right", "up" or "down". */
    wipe: (tl, targets, at, { from = "left", duration = 0.55, stagger = 0.08 } = {}) => {
      const start = { left: "inset(0% 100% 0% 0%)", right: "inset(0% 0% 0% 100%)", up: "inset(100% 0% 0% 0%)", down: "inset(0% 0% 100% 0%)" }[from];
      return tl.fromTo(all(targets), { clipPath: start }, { clipPath: "inset(0% 0% 0% 0%)", duration, stagger, ease: ease.inOut, immediateRender: false }, at);
    },
    /** Letters slam in one after another. Returns when the last one lands. */
    slam: (tl, el, at, { gap = 0.05, duration = 0.35 } = {}) => {
      const parts = split(el, "letters");
      parts.forEach((p, i) => tl.fromTo(p, { opacity: 0, scale: 1.8, y: -30, filter: "blur(10px)" }, { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", duration, ease: ease.out, immediateRender: false }, at + i * gap));
      return at + (parts.length - 1) * gap + duration;
    },
    /** Type text on, one letter at a time, with an optional caret element. */
    type: (tl, el, at, { perLetter = 0.045, caret = null } = {}) => {
      const parts = split(el, "letters");
      parts.forEach((p, i) => tl.set(p, { opacity: 1 }, at + i * perLetter));
      tl.set(parts, { opacity: 0 }, 0);
      if (caret) tl.fromTo(caret, { opacity: 1 }, { opacity: 0, duration: 0.01, repeat: 9, yoyo: true, repeatDelay: 0.25, immediateRender: false }, at + parts.length * perLetter);
      return at + parts.length * perLetter;
    },
    /** Count a number up in the element's text. */
    count: (tl, el, to, at, { from = 0, duration = 1.2, decimals = 0, prefix = "", suffix = "" } = {}) => {
      const state = { n: from };
      const show = () => { el.textContent = prefix + state.n.toFixed(decimals).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",") + suffix; };
      show();
      return tl.to(state, { n: to, duration, ease: "power2.out", onUpdate: show }, at);
    },
    /** A slow push for the whole scene so no stretch looks frozen. */
    drift: (tl, targets, duration, { scale = 1.06, at = 0 } = {}) =>
      tl.fromTo(all(targets), { scale: 1 }, { scale, duration, ease: "none" }, at),
    /** Draw SVG paths at their true lengths. */
    trace: (tl, targets, at, { duration=0.7, stagger=0.06 }={}) => {
      all(targets).forEach((el,i)=>{
        const length=el.getTotalLength();
        tl.set(el,{strokeDasharray:length,strokeDashoffset:length},0);
        tl.to(el,{strokeDashoffset:0,duration,ease:ease.inOut},at+i*stagger);
      });
      return tl;
    },
    /** Camera move on a group, focused on a normalized point inside it. */
    focus: (tl, target, at, { x=0.5,y=0.5,scale=1.18,duration=0.65 }={}) =>
      tl.to(target,{transformOrigin:"50% 50%",scale,
        xPercent:Math.max((1-scale)*50,Math.min((scale-1)*50,(0.5-x)*scale*100)),
        yPercent:Math.max((1-scale)*50,Math.min((scale-1)*50,(0.5-y)*scale*100)),duration,ease:ease.inOut},at),
    /** Parallax layers ordered from far to near. */
    depth: (tl,targets,at,{x=32,y=12,duration=1}={})=>{
      const layers=all(targets);
      layers.forEach((layer,i)=>{
        const factor=(i+1)/layers.length;
        tl.fromTo(layer,{x:factor*x,y:factor*y},{x:0,y:0,duration,ease:ease.out},at);
      });
      return tl;
    },
    /** Leave: fade and lift out. */
    exit: (tl, targets, at, { y = -24, duration = 0.3 } = {}) =>
      tl.to(all(targets), { opacity: 0, y, duration, ease: ease.in }, at),
  };
})();`;
}

// ../../client/src/ai-video/compiler/compile.ts
var DISSOLVE_SECONDS = 0.4;
var DIP_HALF_SECONDS = 0.25;
var FLASH_SECONDS = 0.2;
var MUSIC_FADE_SECONDS = 1.5;
var SHAKE_OFFSETS = [
  [14, -9],
  [-11, 7],
  [9, 12],
  [-13, -6],
  [7, -11],
  [-6, 9],
  [4, -4],
  [0, 0]
];
var FONT_WEIGHTS = {
  Thin: 100,
  ExtraLight: 200,
  Light: 300,
  Regular: 400,
  Medium: 500,
  SemiBold: 600,
  Bold: 700,
  ExtraBold: 800,
  Black: 900
};
var num = (value) => String(Math.round(value * 1e3) / 1e3);
function framingStyle(framing) {
  if (!framing || framing.zoom <= 1) return null;
  const zoom = framing.zoom;
  const offset = (focus) => num(Math.max(1 - zoom, Math.min(0, 0.5 - zoom * focus)) * 100);
  return `transform:translate(${offset(framing.x)}%,${offset(framing.y)}%) scale(${num(zoom)});transform-origin:top left`;
}
function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function attributes(values) {
  return Object.entries(values).filter(
    (entry) => entry[1] !== null && entry[1] !== void 0 && entry[1] !== false
  ).map(
    ([key, value]) => value === true ? key : `${key}="${escapeHtml(typeof value === "number" ? num(value) : value)}"`
  ).join(" ");
}
function fontFace(path2) {
  const match = /([^/\\]+)-([A-Za-z]+)\.(ttf|otf|woff2?)$/.exec(path2);
  if (!match) return null;
  const [base, ...variants] = match[1].split("_");
  const family = [base.replace(/([a-z])([A-Z])/g, "$1 $2"), ...variants].join(" ");
  const italic = match[2].endsWith("Italic");
  const weightName = match[2].replace(/Italic$/, "") || "Regular";
  const weight = FONT_WEIGHTS[weightName];
  if (!weight) return null;
  const format = { ttf: "truetype", otf: "opentype", woff: "woff", woff2: "woff2" }[match[3]];
  return `@font-face { font-family: "${family}"; src: url("${path2}") format("${format}"); font-weight: ${weight}; font-style: ${italic ? "italic" : "normal"}; }`;
}
function placeShots(document) {
  let cursor = 0;
  return document.shots.map((shot) => {
    const start = cursor;
    cursor = Math.round((cursor + shot.duration) * 1e3) / 1e3;
    return { id: shot.id, start, end: cursor };
  });
}
function compositionId(path2) {
  return path2.replace(/^compositions\//, "").replace(/\.html$/, "");
}
function dissolveOverlap(previous, shot, media, fps) {
  const preRoll = shot.scene || media?.kind === "photo" ? Number.POSITIVE_INFINITY : shot.sourceIn / shot.speed;
  const overlap = Math.min(DISSOLVE_SECONDS, previous.duration / 2, shot.duration / 2, preRoll);
  const frames = Math.floor(overlap * fps);
  return frames >= 1 ? frames / fps : 0;
}
function moveTweens(target, move, start, duration) {
  const at = num(start);
  const span = num(Math.max(duration - 1e-3, 1e-3));
  switch (move) {
    case "push-in":
      return [
        `tl.fromTo("${target}", { scale: 1 }, { scale: 1.12, duration: ${span}, ease: "none" }, ${at});`
      ];
    case "pull-out":
      return [
        `tl.fromTo("${target}", { scale: 1.12 }, { scale: 1, duration: ${span}, ease: "none" }, ${at});`
      ];
    case "pan-left":
      return [
        `tl.fromTo("${target}", { scale: 1.15, xPercent: 5 }, { scale: 1.15, xPercent: -5, duration: ${span}, ease: "none" }, ${at});`
      ];
    case "pan-right":
      return [
        `tl.fromTo("${target}", { scale: 1.15, xPercent: -5 }, { scale: 1.15, xPercent: 5, duration: ${span}, ease: "none" }, ${at});`
      ];
    case "punch":
      return [
        `tl.fromTo("${target}", { scale: 1.25 }, { scale: 1, duration: ${num(Math.min(0.3, duration))}, ease: "power3.out" }, ${at});`
      ];
    case "shake": {
      const step = Math.min(0.06, duration / SHAKE_OFFSETS.length);
      return [
        `tl.set("${target}", { scale: 1.06 }, ${at});`,
        ...SHAKE_OFFSETS.map(
          ([x, y], i) => `tl.to("${target}", { x: ${x}, y: ${y}, duration: ${num(step)}, ease: "none" }, ${num(start + i * step)});`
        )
      ];
    }
    default:
      return [];
  }
}
var CAMERA_EASE = {
  smooth: "power2.inOut",
  snap: "power3.out",
  linear: "none"
};
function contentBox(frame, source, fit) {
  const W = frame.width;
  const H = frame.height;
  const sw = source.width || W;
  const sh = source.height || H;
  const scale = fit === "contain-blur" ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  return { W, H, dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
}
function cameraTweens(target, keys, start, duration, frame, source, fit, setAt = start) {
  const { W, H, dw, dh, ox, oy } = contentBox(frame, source, fit);
  const clamp2 = (value, a, b) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), value));
  const pose = (key) => {
    const px = ox + key.x * dw;
    const py = oy + key.y * dh;
    const z2 = key.zoom;
    const x = clamp2(W / 2 - z2 * px, W - z2 * (ox + dw), -z2 * ox);
    const y = clamp2(H / 2 - z2 * py, H - z2 * (oy + dh), -z2 * oy);
    return `x: ${num(x)}, y: ${num(y)}, scale: ${num(z2)}`;
  };
  const tweens = [`tl.set("${target}", { ${pose(keys[0])}, transformOrigin: "0 0" }, ${num(setAt)});`];
  for (let i = 1; i < keys.length; i++) {
    const from = Math.min(keys[i - 1].at, duration);
    const to = Math.min(keys[i].at, duration);
    if (to <= from) continue;
    tweens.push(
      `tl.to("${target}", { ${pose(keys[i])}, duration: ${num(to - from)}, ease: "${CAMERA_EASE[keys[i].ease ?? "smooth"]}" }, ${num(start + from)});`
    );
  }
  return tweens;
}
var MARK_COLOR = "#5B8CFF";
var CURSOR_SVG = '<svg viewBox="0 0 28 40" width="28" height="40"><path d="M2 2 L2 32 L10 25 L15 37 L21 34 L16 23 L26 23 Z" fill="#111" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg>';
function zoomAt(camera, t) {
  if (!camera?.length) return 1;
  if (t <= camera[0].at) return camera[0].zoom;
  for (let i = 1; i < camera.length; i++) {
    const a = camera[i - 1];
    const b = camera[i];
    if (t <= b.at) return a.zoom + (b.zoom - a.zoom) * (t - a.at) / Math.max(1e-6, b.at - a.at);
  }
  return camera[camera.length - 1].zoom;
}
function markLayer(shotId, marks, start, frame, source, fit, camera) {
  const { dw, dh, ox, oy } = contentBox(frame, source, fit);
  const px = (x) => ox + x * dw;
  const py = (y) => oy + y * dh;
  const html = [];
  const tweens = [];
  const fadeOut = (id, mark) => {
    const out = Math.min(0.2, mark.duration / 3);
    tweens.push(`tl.to("#${id}", { opacity: 0, duration: ${num(out)}, ease: "power1.in" }, ${num(start + mark.at + mark.duration - out)});`);
  };
  marks.forEach((mark, index) => {
    const id = `shot-${shotId}-mark-${index}`;
    const color = mark.color ?? MARK_COLOR;
    const k = num(1 / zoomAt(camera, mark.at + 0.15));
    const at = num(start + mark.at);
    tweens.push(`tl.set("#${id}", { opacity: 0 }, 0);`);
    if (mark.type === "highlight") {
      html.push(`<div ${attributes({ id, class: `mark mark-box${mark.dim ? " dim" : ""}`, style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;width:${num(mark.w * dw)}px;height:${num(mark.h * dh)}px;--c:${color};--k:${k}` })}></div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: ${num(Math.min(0.25, mark.duration / 3))}, ease: "power2.out", immediateRender: false }, ${at});`);
      fadeOut(id, mark);
    } else if (mark.type === "click") {
      html.push(`<div ${attributes({ id, class: "mark mark-click", style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;--c:${color};--k:${k}` })}></div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 1, scale: 0.3 }, { opacity: 0, scale: 1.6, duration: ${num(Math.min(0.6, mark.duration))}, ease: "power2.out", immediateRender: false }, ${at});`);
    } else if (mark.type === "callout") {
      const offset = { top: "y: 12", bottom: "y: -12", left: "x: 12", right: "x: -12" }[mark.side ?? "top"];
      const side = mark.side ?? "top";
      const align = side === "top" || side === "bottom" ? mark.x > 0.7 ? " align-end" : mark.x < 0.3 ? " align-start" : "" : "";
      html.push(`<div ${attributes({ id, class: `mark mark-callout side-${side}${align}`, style: `left:${num(px(mark.x))}px;top:${num(py(mark.y))}px;--c:${color};--k:${k}` })}>${escapeHtml(mark.text ?? "")}</div>`);
      tweens.push(`tl.fromTo("#${id}", { opacity: 0, ${offset} }, { opacity: 1, x: 0, y: 0, duration: ${num(Math.min(0.3, mark.duration / 3))}, ease: "power3.out", immediateRender: false }, ${at});`);
      fadeOut(id, mark);
    } else if (mark.type === "cursor" && mark.path) {
      const [first, ...rest] = mark.path;
      html.push(`<div ${attributes({ id, class: "mark mark-cursor", style: `--k:${k}` })}>${CURSOR_SVG}</div>`);
      tweens.push(`tl.set("#${id}", { opacity: 1, x: ${num(px(first.x))}, y: ${num(py(first.y))} }, ${at});`);
      let previous = first;
      for (const point of rest) {
        const span = point.at - previous.at;
        if (span > 0)
          tweens.push(`tl.to("#${id}", { x: ${num(px(point.x))}, y: ${num(py(point.y))}, duration: ${num(span)}, ease: "power2.inOut" }, ${num(start + previous.at)});`);
        previous = point;
      }
      for (const click of mark.clicks ?? []) {
        tweens.push(`tl.to("#${id}", { scale: 0.82, duration: 0.07, ease: "power1.out" }, ${num(start + click)});`);
        tweens.push(`tl.to("#${id}", { scale: 1, duration: 0.12, ease: "power1.out" }, ${num(start + click + 0.07)});`);
      }
      fadeOut(id, mark);
    }
  });
  return { html: html.join(""), tweens };
}
var MARK_CSS = [
  ".frame > .cam { position: absolute; inset: 0; }",
  ".cam > .clip { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }",
  ".cam > .clip.contained { object-fit: contain; }",
  ".mark { position: absolute; opacity: 0; pointer-events: none; --k: 1; }",
  ".mark-box { border: calc(4px * var(--k)) solid var(--c); border-radius: calc(14px * var(--k)); box-shadow: 0 0 0 calc(2px * var(--k)) rgba(0,0,0,0.35), 0 0 calc(28px * var(--k)) var(--c); }",
  ".mark-box.dim { box-shadow: 0 0 0 9999px rgba(0,0,0,0.5), 0 0 calc(28px * var(--k)) var(--c); }",
  ".mark-click { width: calc(64px * var(--k)); height: calc(64px * var(--k)); translate: -50% -50%; border: calc(4px * var(--k)) solid var(--c); border-radius: 50%; box-shadow: 0 0 calc(18px * var(--k)) var(--c); }",
  ".mark-callout { padding: calc(10px * var(--k)) calc(18px * var(--k)); border-radius: 999px; background: rgba(12,12,18,0.9); border: calc(2px * var(--k)) solid var(--c); color: #fff; font: 600 calc(30px * var(--k))/1.2 var(--kit-body); white-space: nowrap; }",
  ".mark-callout.side-top { translate: -50% calc(-100% - 20px * var(--k)); }",
  ".mark-callout.side-bottom { translate: -50% calc(20px * var(--k)); }",
  ".mark-callout.side-top.align-end { translate: calc(-100% + 24px * var(--k)) calc(-100% - 20px * var(--k)); }",
  ".mark-callout.side-bottom.align-end { translate: calc(-100% + 24px * var(--k)) calc(20px * var(--k)); }",
  ".mark-callout.side-top.align-start { translate: calc(-24px * var(--k)) calc(-100% - 20px * var(--k)); }",
  ".mark-callout.side-bottom.align-start { translate: calc(-24px * var(--k)) calc(20px * var(--k)); }",
  ".mark-callout.side-left { translate: calc(-100% - 20px * var(--k)) -50%; }",
  ".mark-callout.side-right { translate: calc(20px * var(--k)) -50%; }",
  ".mark-cursor { left: 0; top: 0; transform-origin: 2px 2px; scale: var(--k); filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5)); }"
];
function placementAttributes(composition, variables, timing, format, context) {
  const resolved = Object.fromEntries(
    Object.entries(variables).map(([key, value]) => {
      const ref = typeof value === "string" ? MEDIA_REF.exec(value) : null;
      return [key, ref ? context.media[ref[1]]?.src ?? "" : value];
    })
  );
  return {
    "data-composition-id": compositionId(composition),
    "data-composition-src": composition,
    ...timing,
    "data-width": format.width,
    "data-height": format.height,
    "data-variable-values": Object.keys(resolved).length ? JSON.stringify(resolved) : null
  };
}
function compileDocument(document, context) {
  const { width, height, fps } = document.format;
  const placed = placeShots(document);
  const total = placed.length ? placed[placed.length - 1].end : 0;
  const elements = [];
  let usesMarks = false;
  const tweens = [
    'tl.set("#fx-flash", { opacity: 0 }, 0);',
    'tl.set("#fx-dip", { opacity: 0 }, 0);'
  ];
  document.shots.forEach((shot, index) => {
    const media = shot.mediaId ? context.media[shot.mediaId] : void 0;
    const { start } = placed[index];
    const frame = `#shot-${shot.id}-frame`;
    const previous = index > 0 ? document.shots[index - 1] : null;
    const overlap = previous && shot.transitionIn === "dissolve" ? dissolveOverlap(previous, shot, media, fps) : 0;
    const clipStart = start - overlap;
    const clipDuration = shot.duration + overlap;
    const identity = {
      id: `shot-${shot.id}`,
      class: "clip",
      "data-slot-id": shot.id,
      "data-ref-shot-id": shot.refShot
    };
    const timing = {
      "data-start": clipStart,
      "data-duration": clipDuration,
      "data-track-index": 0
    };
    const source = {
      ...identity,
      ...timing,
      src: media?.src ?? "",
      style: framingStyle(shot.framing)
    };
    const panelLayout = shot.creatorLayout && media && !shot.scene ? (shot.creatorLayout.top ? ["top", "speaker"] : ["speaker"]).map((role) => {
      if (!media.width || !media.height) throw new Error(`Missing source dimensions for panel layout on ${shot.id}`);
      const crop = shot.creatorLayout[role];
      const panelWidth = document.format.width;
      const seam = shot.creatorLayout.top ? Math.round(document.format.height * 860 / 1920) : 0;
      const panelHeight = role === "top" ? seam : document.format.height - seam;
      const scale = Math.max(panelWidth / (crop.width * media.width), panelHeight / (crop.height * media.height));
      const width2 = media.width * scale;
      const height2 = media.height * scale;
      const left = (panelWidth - crop.width * width2) / 2 - crop.x * width2;
      const top = (panelHeight - crop.height * height2) / 2 - crop.y * height2;
      const panelSource = {
        ...timing,
        id: `shot-${shot.id}-${role}`,
        src: media.src,
        style: `position:absolute;max-width:none;width:${num(width2)}px;height:${num(height2)}px;left:${num(left)}px;top:${num(top)}px`
      };
      const element = media.kind === "photo" ? `<img ${attributes({ ...panelSource, alt: "" })} />` : `<video ${attributes({
        ...panelSource,
        "data-media-start": Math.max(0, shot.sourceIn - overlap * shot.speed),
        "data-playback-rate": shot.speed !== 1 ? shot.speed : null,
        ...role === "speaker" && document.clipAudio > 0 && media.hasAudio ? { "data-has-audio": "true", "data-volume": document.clipAudio } : { muted: true },
        playsinline: true
      })}></video>`;
      return `<div data-creator-panel="${role}" style="position:absolute;overflow:hidden;left:0;top:${role === "top" ? 0 : seam}px;width:${panelWidth}px;height:${panelHeight}px">${element}</div>`;
    }).join("") : null;
    const backdrop = shot.fit === "contain-blur" && media && !shot.scene && !panelLayout ? media.kind === "photo" ? `<img ${attributes({ ...timing, id: `shot-${shot.id}-backdrop`, class: "clip backdrop", src: media.src, alt: "" })} />` : `<video ${attributes({
      ...timing,
      id: `shot-${shot.id}-backdrop`,
      class: "clip backdrop",
      src: media.src,
      "data-media-start": Math.max(0, shot.sourceIn - overlap * shot.speed),
      "data-playback-rate": shot.speed !== 1 ? shot.speed : null,
      muted: true,
      playsinline: true
    })}></video>` : "";
    if (backdrop) source.class = "clip contained";
    const layered = Boolean((shot.camera?.length || shot.marks?.length) && media && !shot.scene && !panelLayout);
    const marks = layered && shot.marks?.length ? markLayer(shot.id, shot.marks, start, document.format, media, shot.fit, shot.camera) : null;
    if (marks) {
      usesMarks = true;
      tweens.push(...marks.tweens);
    }
    const footage = panelLayout ? `<div ${attributes({ ...identity, style: "position:absolute;inset:0" })}>${panelLayout}</div>` : shot.scene ? `<div ${attributes({ ...identity, ...placementAttributes(shot.scene.composition, { ...shot.scene.variables, __editorOwner: shot.id, __editorDuration: shot.duration }, timing, document.format, context) })}></div>` : media?.kind === "photo" ? `<img ${attributes({ ...source, alt: "" })} />` : `<video ${attributes({
      ...source,
      "data-media-start": Math.max(0, shot.sourceIn - overlap * shot.speed),
      "data-playback-rate": shot.speed !== 1 ? shot.speed : null,
      ...document.clipAudio > 0 && media?.hasAudio ? { "data-has-audio": "true", "data-volume": document.clipAudio } : { muted: true },
      playsinline: true
    })}></video>`;
    const clip = layered ? `<div id="shot-${shot.id}-cam" class="cam">${footage}${marks?.html ?? ""}</div>` : footage;
    if (layered) usesMarks = true;
    elements.push(`<div id="shot-${shot.id}-frame" class="frame">${backdrop}${clip}</div>`);
    if (overlap > 0) {
      tweens.push(
        `tl.fromTo("${frame}", { opacity: 0 }, { opacity: 1, duration: ${num(overlap)}, ease: "none" }, ${num(clipStart)});`
      );
    }
    if (previous && shot.transitionIn === "flash") {
      const span = Math.min(FLASH_SECONDS, shot.duration * 0.8);
      tweens.push(`tl.set("#fx-flash", { opacity: 1 }, ${num(start)});`);
      tweens.push(
        `tl.to("#fx-flash", { opacity: 0, duration: ${num(span)}, ease: "power2.out" }, ${num(start)});`
      );
    }
    if (previous && shot.transitionIn === "dip") {
      const half = Math.min(DIP_HALF_SECONDS, previous.duration / 2, shot.duration / 2);
      tweens.push(
        `tl.to("#fx-dip", { opacity: 1, duration: ${num(half)}, ease: "power1.in" }, ${num(start - half)});`
      );
      tweens.push(
        `tl.to("#fx-dip", { opacity: 0, duration: ${num(half)}, ease: "power1.out" }, ${num(start)});`
      );
    }
    tweens.push(...moveTweens(frame, shot.move, start, shot.duration));
    if (layered && shot.camera?.length)
      tweens.push(...cameraTweens(`#shot-${shot.id}-cam`, shot.camera, start, shot.duration, document.format, media, shot.fit, clipStart));
  });
  const sortedOverlays = [...document.overlays].sort(
    (a, b) => a.start - b.start || a.id.localeCompare(b.id)
  );
  const overlays = sortedOverlays.map(
    (overlay) => `<div ${attributes({
      id: `ov-${overlay.id}`,
      class: `overlay overlay-${overlay.lane}`,
      ...placementAttributes(
        overlay.composition,
        { ...overlay.variables, __editorOwner: overlay.id, __editorDuration: overlay.duration },
        {
          "data-start": overlay.start,
          "data-duration": overlay.duration,
          "data-track-index": overlay.lane === "graphics" ? 2 : overlay.lane === "text" ? 3 : overlay.lane === "captions" ? 4 : 5
        },
        document.format,
        context
      )
    })}></div>`
  );
  const issue = voiceIssues(document)[0];
  if (issue) throw Error(issue);
  const cues = document.storyboard?.cues ?? [];
  const voice = cues.map((cue, i) => "<audio " + attributes({
    id: "narration-" + i,
    "data-timeline-role": "voiceover",
    "data-start": cue.start,
    "data-duration": cue.duration,
    "data-track-index": 11,
    "data-volume": document.storyboard.settings.volume,
    src: cue.src
  }) + "></audio>").join("\n      ");
  let music = "";
  const song = document.music ? context.media[document.music.mediaId] : void 0;
  if (document.music && song) {
    const length = Math.min(total, Math.max(0, song.duration - document.music.start));
    const fade = Math.min(MUSIC_FADE_SECONDS, length / 2);
    const volume = document.music.volume;
    const lane = {
      version: 1,
      lanes: [
        {
          target: "volume",
          points: cues.length && document.storyboard.settings.volume > 0 ? duckPoints(cues, length, volume, fade) : [
            { t: 0, v: volume },
            { t: Number(num(length - fade)), v: volume },
            { t: Number(num(length)), v: 0 }
          ]
        }
      ]
    };
    music = `<audio ${attributes({
      id: "music",
      "data-timeline-role": "music",
      "data-start": 0,
      "data-duration": length,
      "data-media-start": document.music.start,
      "data-track-index": 10,
      "data-volume": 1,
      "data-automation": JSON.stringify(lane),
      src: song.src
    })}></audio>`;
  }
  const fontFaces = context.fonts.map(fontFace).filter((rule) => !!rule);
  const indent = (lines, spaces) => lines.map((line) => " ".repeat(spaces) + line).join("\n");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${width}, height=${height}" />
    <title>${escapeHtml(document.title)}</title>
    <script src="${escapeHtml(context.gsapSrc)}"></script>
    <script>
${kitScript(document.style)}
    </script>
    <style>
      ${kitCss(document.style)}
${indent(fontFaces, 6)}
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: #000; }
      .frame { position: absolute; inset: 0; z-index: 1; }
      .frame > .clip { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
      .frame > .clip.backdrop { filter: blur(48px) brightness(0.5) saturate(1.2); transform: scale(1.2); }
      .frame > .clip.contained { object-fit: contain; }${usesMarks ? MARK_CSS.map((rule) => `
      ${rule}`).join("") : ""}
      .fx { position: absolute; inset: 0; z-index: 10; pointer-events: none; opacity: 0; }
      #fx-flash { background: #fff; }
      #fx-dip { background: #000; }
      .overlay { position: absolute; inset: 0; }
      .overlay-graphics { z-index: 20; }
      .overlay-text { z-index: 30; }
      .overlay-captions { z-index: 40; }
      .overlay-sponsor { z-index: 50; }
    </style>
  </head>
  <body>
    <div ${attributes({ id: "root", "data-composition-id": "main", "data-start": 0, "data-duration": total, "data-width": width, "data-height": height, "data-fps": fps })}>
${indent(elements, 6)}
      <div id="fx-dip" class="fx"></div>
      <div id="fx-flash" class="fx"></div>
${indent(overlays, 6)}${voice ? "\n      " + voice : ""}${music ? `
      ${music}` : ""}
    </div>
    <script>
      window.__timelines ??= {};
      const tl = gsap.timeline({ paused: true });
${indent(tweens, 6)}
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}

// ../../client/src/ai-video/director/creatorLayout.ts
function creatorLayoutIssues(document, sourceId) {
  if (document.format.width >= document.format.height) return [];
  const footage = document.shots.filter((shot) => shot.mediaId === sourceId && !shot.scene);
  if (!footage.length) return ["Keep the VOD source footage and its speech in the edit."];
  return footage.flatMap((shot) => !shot.creatorLayout ? [`Shot ${shot.id}: inspect source frames and provide a measured creatorLayout.speaker rectangle. Add creatorLayout.top only for relevant visual evidence. A blindly center-cropped VOD is not a reviewed layout.`] : []);
}

// ../../client/src/ai-video/director/frameScan.ts
var SCAN_FPS = 10;
var WASHOUT_LIFT = 40;
var WASHOUT_MIN_MEAN = 150;
var WASHOUT_MAX_STD = 35;
var WASHOUT_MIN_SECONDS = 0.25;
var BLANK_WHITE_MEAN = 245;
var BLANK_BLACK_MEAN = 8;
var BLANK_MAX_STD = 5;
var BLANK_MIN_SECONDS = 0.3;
var FROZEN_MAX_CHANGE = 0.15;
var FROZEN_MIN_SECONDS = 1.5;
var EDGE = 0.05;
function frameScanPlan(document, fps = SCAN_FPS) {
  const placed = placeShots(document);
  const scenes = [];
  const skip = [];
  document.shots.forEach((shot, index) => {
    const { start, end } = placed[index];
    if (shot.scene) scenes.push({ id: shot.id, label: shot.scene.label || shot.description || shot.id, start, end });
    const previous = document.shots[index - 1];
    if (!previous) return;
    if (shot.transitionIn === "flash") skip.push([start - EDGE, start + Math.min(FLASH_SECONDS, shot.duration * 0.8) + 0.1]);
    if (shot.transitionIn === "dip") {
      const half = Math.min(DIP_HALF_SECONDS, previous.duration / 2, shot.duration / 2);
      skip.push([start - half - EDGE, start + half + EDGE]);
    }
  });
  const step = 1 / fps;
  const times = [];
  for (const scene of scenes) {
    for (let t = scene.start; t < scene.end - 1e-6; t += step) times.push(Math.round(t * 1e3) / 1e3);
  }
  return { times, scenes, skip };
}
function frameScanFindings(document, samples) {
  const { scenes, skip } = frameScanPlan(document);
  const skipped = (t) => skip.some(([a, b]) => t >= a && t <= b);
  const findings = [];
  for (const scene of scenes) {
    const inside = samples.filter((sample) => sample.time >= scene.start && sample.time < scene.end).sort((a, b) => a.time - b.time);
    if (inside.length < 2) continue;
    const usual = median(inside.filter((sample) => !skipped(sample.time)).map((sample) => sample.mean));
    const where = `in ${scene.id} (${scene.label})`;
    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean >= WASHOUT_MIN_MEAN && s.std <= WASHOUT_MAX_STD && s.mean >= usual + WASHOUT_LIFT, WASHOUT_MIN_SECONDS))
      findings.push(`[error] frame-washout: the whole frame is washed out from ${fmt(from)} to ${fmt(to)} s ${where}. A gsap.fromTo renders its from-state from frame 0 until its tween starts; for a layer that appears mid-scene use immediateRender: false or start it hidden in CSS.`);
    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean >= BLANK_WHITE_MEAN && s.std <= BLANK_MAX_STD, BLANK_MIN_SECONDS))
      findings.push(`[error] frame-blank: the frame is plain white from ${fmt(from)} to ${fmt(to)} s ${where}.`);
    for (const [from, to] of runs(inside, (s) => !skipped(s.time) && s.mean <= BLANK_BLACK_MEAN && s.std <= BLANK_MAX_STD, BLANK_MIN_SECONDS))
      findings.push(`[error] frame-blank: the frame is black or empty from ${fmt(from)} to ${fmt(to)} s ${where}. Check that the background and content are visible from the scene's first frame.`);
    const still = inside.slice(1).map((sample, i) => ({ ...sample, change: thumbChange(inside[i], sample) }));
    for (const [from, to] of runs(still, (s) => s.change < FROZEN_MAX_CHANGE, FROZEN_MIN_SECONDS))
      findings.push(`[warning] frame-frozen: nothing moves from ${fmt(from)} to ${fmt(to)} s ${where}. Keep a slow drift, scale or parallax running through the whole scene.`);
  }
  return findings;
}
function runs(samples, match, minSeconds) {
  const found = [];
  let first = null;
  let last = null;
  const close = () => {
    if (first && last && last.time - first.time + 1 / SCAN_FPS >= minSeconds - 1e-6) found.push([first.time, last.time]);
    first = last = null;
  };
  for (const sample of samples) {
    if (match(sample)) {
      first ??= sample;
      last = sample;
    } else close();
  }
  close();
  return found;
}
function thumbChange(a, b) {
  const n = Math.min(a.thumb.length, b.thumb.length);
  if (!n) return Number.POSITIVE_INFINITY;
  let total = 0;
  for (let i = 0; i < n; i++) total += Math.abs(a.thumb[i] - b.thumb[i]);
  return total / n;
}
function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
var fmt = (t) => (Math.round(t * 100) / 100).toString();

// ../../client/src/ai-video/director/musicScore.ts
var MUSIC_STYLES = ["synthwave", "house", "pop", "hiphop", "lofi", "cinematic", "ambient", "rock", "none"];
var SOUND_EFFECTS = ["click", "tick", "type", "pop", "whoosh", "swoosh", "chime", "success", "impact", "riser"];
var MAX_EFFECTS = 300;
var MAX_TYPING = 60;
var MAX_DUCKS = 20;
var MUSIC_ENERGIES = ["intro", "low", "mid", "high", "drop", "break", "outro"];
var MUSIC_HITS = ["impact", "riser", "whoosh", "stop"];
var CHORD = /^[A-G][#b]?(m7|maj7|m9|sus2|sus4|dim|add9|m|7|5)?$/;
var MIN_BPM = 60;
var MAX_BPM = 180;
var MAX_MUSIC_SECONDS = 600;
var MAX_SECTIONS = 40;
var MAX_HITS = 64;
var isObject2 = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function validateScore(input) {
  const errors = [];
  const raw = isObject2(input) ? input : {};
  if (!isObject2(input)) return { score: null, errors: ["The score must be an object."] };
  const style = MUSIC_STYLES.includes(raw.style) ? raw.style : null;
  if (!style) errors.push(`style must be one of ${MUSIC_STYLES.join(", ")}.`);
  const effectsOnly = style === "none";
  const bpm = typeof raw.bpm === "number" && Number.isFinite(raw.bpm) ? Math.round(raw.bpm * 100) / 100 : effectsOnly ? 120 : NaN;
  if (!(bpm >= MIN_BPM && bpm <= MAX_BPM)) errors.push(`bpm must be a number from ${MIN_BPM} to ${MAX_BPM}.`);
  const key = typeof raw.key === "string" ? raw.key.slice(0, 20) : "";
  const isNum = (value) => typeof value === "number" && Number.isFinite(value);
  const rawSections = effectsOnly ? [] : Array.isArray(raw.sections) ? raw.sections.slice(0, MAX_SECTIONS + 1) : [];
  if (!effectsOnly && (!rawSections.length || rawSections.length > MAX_SECTIONS))
    errors.push(`sections must be a list of 1 to ${MAX_SECTIONS} sections.`);
  const sections = rawSections.map((value, index) => {
    const section = isObject2(value) ? value : {};
    const where = `sections[${index}]`;
    const bars = typeof section.bars === "number" && Number.isInteger(section.bars) ? section.bars : 0;
    if (bars < 1 || bars > 64) errors.push(`${where}: bars must be a whole number from 1 to 64.`);
    const energy = MUSIC_ENERGIES.includes(section.energy) ? section.energy : null;
    if (!energy) errors.push(`${where}: energy must be one of ${MUSIC_ENERGIES.join(", ")}.`);
    const chords = Array.isArray(section.chords) ? section.chords.map(String).slice(0, 16) : [];
    if (!chords.length) errors.push(`${where}: give at least one chord (one per bar, repeating).`);
    const bad = chords.filter((chord) => !CHORD.test(chord.trim()));
    if (bad.length) errors.push(`${where}: unknown chord ${bad.join(", ")}. Use names like Am, F, C#m7, Bbmaj7, Dsus4, G5.`);
    return { bars, energy: energy ?? "mid", chords: chords.map((chord) => chord.trim()) };
  });
  const seconds = effectsOnly ? isNum(raw.seconds) ? Math.round(raw.seconds * 1e3) / 1e3 : NaN : void 0;
  if (effectsOnly && !(seconds >= 1 && seconds <= MAX_MUSIC_SECONDS))
    errors.push(`An effects-only track (style "none") needs seconds from 1 to ${MAX_MUSIC_SECONDS}: the video's length.`);
  const timing = effectsOnly ? seconds ?? 0 : bpm > 0 ? scoreSeconds({ bpm, sections }) : 0;
  if (timing > MAX_MUSIC_SECONDS) errors.push(`The music is ${Math.round(timing)} s long; the limit is ${MAX_MUSIC_SECONDS} s.`);
  const totalBeats = sections.reduce((sum, section) => sum + section.bars, 0) * 4;
  const rawHits = Array.isArray(raw.hits) ? raw.hits : [];
  if (rawHits.length > MAX_HITS) errors.push(`At most ${MAX_HITS} hits.`);
  const hits = effectsOnly ? [] : rawHits.slice(0, MAX_HITS).flatMap((value, index) => {
    const hit = isObject2(value) ? value : {};
    const beat = typeof hit.beat === "number" && Number.isFinite(hit.beat) ? Math.round(hit.beat * 4) / 4 : NaN;
    const sound = MUSIC_HITS.includes(hit.sound) ? hit.sound : null;
    if (!(beat >= 0 && beat <= totalBeats) || !sound) {
      errors.push(`hits[${index}]: needs a beat from 0 to ${totalBeats} and a sound (${MUSIC_HITS.join(", ")}).`);
      return [];
    }
    return [{ beat, sound }];
  });
  const rawEffects = Array.isArray(raw.effects) ? raw.effects : [];
  if (rawEffects.length > MAX_EFFECTS) errors.push(`At most ${MAX_EFFECTS} effects.`);
  const effects = rawEffects.slice(0, MAX_EFFECTS).flatMap((value, index) => {
    const effect = isObject2(value) ? value : {};
    const sound = SOUND_EFFECTS.includes(effect.sound) ? effect.sound : null;
    const byTime = isNum(effect.time) && effect.time >= 0;
    const byShot = typeof effect.shot === "string" && isNum(effect.sourceTime) && effect.sourceTime >= 0;
    if (!sound || byTime === byShot) {
      errors.push(`effects[${index}]: needs a sound (${SOUND_EFFECTS.join(", ")}) and either time, or shot plus sourceTime.`);
      return [];
    }
    const gain = isNum(effect.gain) ? Math.min(2, Math.max(0, effect.gain)) : void 0;
    return [{ sound, ...gain !== void 0 && { gain }, ...byTime ? { time: effect.time } : { shot: effect.shot, sourceTime: effect.sourceTime } }];
  });
  const rawTyping = Array.isArray(raw.typing) ? raw.typing : [];
  if (rawTyping.length > MAX_TYPING) errors.push(`At most ${MAX_TYPING} typing spans.`);
  const typing = rawTyping.slice(0, MAX_TYPING).flatMap((value, index) => {
    const span = isObject2(value) ? value : {};
    if (isNum(span.start) && isNum(span.end) && span.end > span.start && span.start >= 0) return [{ start: span.start, end: span.end }];
    if (typeof span.shot === "string" && isNum(span.sourceStart) && isNum(span.sourceEnd) && span.sourceEnd > span.sourceStart)
      return [{ shot: span.shot, sourceStart: span.sourceStart, sourceEnd: span.sourceEnd }];
    errors.push(`typing[${index}]: give start and end, or shot plus sourceStart and sourceEnd.`);
    return [];
  });
  const rawDuck = Array.isArray(raw.duck) ? raw.duck : [];
  if (rawDuck.length > MAX_DUCKS) errors.push(`At most ${MAX_DUCKS} duck spans.`);
  const duck = rawDuck.slice(0, MAX_DUCKS).flatMap((value, index) => {
    const span = isObject2(value) ? value : {};
    if (!(isNum(span.start) && isNum(span.end) && span.end > span.start && span.start >= 0)) {
      errors.push(`duck[${index}]: give start and end in video seconds.`);
      return [];
    }
    return [{ start: span.start, end: span.end, amount: isNum(span.amount) ? Math.min(0.9, Math.max(0, span.amount)) : 0.5 }];
  });
  const screenSounds = raw.screenSounds === true;
  let bed;
  if (raw.bed !== void 0) {
    const value = isObject2(raw.bed) ? raw.bed : {};
    if (!effectsOnly) errors.push(`bed is only for style "none" (effects over the user's song).`);
    else if (typeof value.mediaId !== "string") errors.push("bed needs the mediaId of the user's song.");
    else bed = { mediaId: value.mediaId, start: isNum(value.start) && value.start >= 0 ? value.start : 0 };
  }
  const ending = raw.ending === "stop" ? "stop" : "ring";
  if (errors.length || !style) return { score: null, errors };
  return {
    score: {
      bpm,
      key,
      style,
      sections,
      hits,
      ending,
      ...effectsOnly && { seconds },
      ...effects.length && { effects },
      ...typing.length && { typing },
      ...duck.length && { duck },
      ...screenSounds && { screenSounds },
      ...bed && { bed }
    },
    errors
  };
}
function scoreSeconds(score) {
  const bars = score.sections.reduce((sum, section) => sum + section.bars, 0);
  return Math.round(bars * 4 * 60 / score.bpm * 1e3) / 1e3;
}
function scoreSummary(score, mediaId) {
  const r = (t) => Math.round(t * 1e3) / 1e3;
  const effects = score.effects?.length ?? 0;
  const typing = score.typing?.length ?? 0;
  const sounds = effects || typing ? `Sound effects: ${effects} placed${typing ? `, plus key ticks over ${typing} typing span${typing > 1 ? "s" : ""}` : ""}${score.duck?.length ? `; music ducked ${score.duck.length}\xD7` : ""}.` : "No sound effects.";
  if (score.style === "none")
    return [
      score.bed ? `Laid sound effects over the song "${score.bed.mediaId}" from ${r(score.bed.start)} s, ${score.seconds} s long, as media "${mediaId}".` : `Composed a ${score.seconds} s sound-effects track (no music) as media "${mediaId}".`,
      `Use it as the music: "music": {"mediaId": "${mediaId}", "start": 0, "volume": ${score.bed ? 0.9 : 1}}${score.bed ? " (the song start is already applied)" : ""}.`,
      sounds
    ].join("\n");
  const beat = 60 / score.bpm;
  let bar = 0;
  const sections = score.sections.map((section) => {
    const start = bar * 4 * beat;
    bar += section.bars;
    return `${section.energy} ${r(start)}\u2013${r(bar * 4 * beat)} s`;
  });
  return [
    `Composed ${scoreSeconds(score)} s of ${score.style} at ${score.bpm} BPM as media "${mediaId}".`,
    `Use it with "music": {"mediaId": "${mediaId}", "start": 0, "volume": 0.9} and set clipAudio to 0, or 0.2\u20130.4 to keep some natural sound.`,
    `Beat grid from 0 s: a beat every ${r(beat)} s, a bar every ${r(beat * 4)} s. Sections: ${sections.join(", ")}.`,
    score.hits.length ? `Hits: ${score.hits.map((hit) => `${hit.sound} at ${r(hit.beat * beat)} s`).join(", ")}.` : "No hits.",
    sounds,
    score.ending === "ring" ? "The last chord rings for about 2 s after the grid ends." : "The music stops at the end of the grid."
  ].join("\n");
}

// ../../client/src/ai-video/director/screenActivity.ts
var MAX_SCREEN_WINDOW = 120;
function screenWindow(activity, start, end) {
  const overlaps = (event) => "time" in event ? event.time >= start && event.time <= end : event.end >= start && event.start <= end;
  return {
    events: activity.events.filter(overlaps),
    cursor: activity.cursor.filter((sample) => sample.time >= start && sample.time <= end)
  };
}

// ../../client/src/ai-video/director/soundEffects.ts
var r3 = (n) => Math.round(n * 1e3) / 1e3;
function shotWindows(document) {
  const windows = /* @__PURE__ */ new Map();
  let start = 0;
  for (const shot of document.shots) {
    const speed = shot.speed || 1;
    windows.set(shot.id, { shot, start, sourceStart: shot.sourceIn, sourceEnd: shot.sourceIn + shot.duration * speed });
    start = r3(start + shot.duration);
  }
  return windows;
}
function toVideoTime(window, sourceTime) {
  if (sourceTime < window.sourceStart - 1e-6 || sourceTime > window.sourceEnd + 1e-6) return null;
  return r3(window.start + (sourceTime - window.sourceStart) / (window.shot.speed || 1));
}
function shotTimingKey(document) {
  return document.shots.map((shot) => `${shot.id}:${shot.mediaId ?? "-"}:${shot.sourceIn}:${shot.duration}:${shot.speed}`).join("|");
}
function scoreUsesShots(score) {
  return Boolean(
    score.screenSounds || score.effects?.some((effect) => effect.shot) || score.typing?.some((span) => span.shot)
  );
}
function resolveSounds(score, document, screen = {}) {
  const errors = [];
  const effects = [];
  const typing = [];
  const windows = document ? shotWindows(document) : /* @__PURE__ */ new Map();
  const needsEdit = "Submit the edit with set_edit first: shot-relative sounds and screenSounds are placed through its shots.";
  if (scoreUsesShots(score) && !document) return { effects, typing, errors: [needsEdit] };
  for (const [index, effect] of (score.effects ?? []).entries()) {
    if (effect.time !== void 0) {
      effects.push({ time: r3(effect.time), sound: effect.sound, ...effect.gain !== void 0 && { gain: effect.gain } });
      continue;
    }
    const window = windows.get(effect.shot);
    const time = window ? toVideoTime(window, effect.sourceTime) : null;
    if (time === null)
      errors.push(
        window ? `effects[${index}]: shot ${effect.shot} shows its clip from ${r3(window.sourceStart)} to ${r3(window.sourceEnd)} s; sourceTime ${effect.sourceTime} is outside it.` : `effects[${index}]: there is no shot ${effect.shot}.`
      );
    else effects.push({ time, sound: effect.sound, ...effect.gain !== void 0 && { gain: effect.gain } });
  }
  for (const [index, span] of (score.typing ?? []).entries()) {
    if (span.start !== void 0 && span.end !== void 0) {
      typing.push({ start: r3(span.start), end: r3(span.end) });
      continue;
    }
    const window = windows.get(span.shot);
    if (!window) {
      errors.push(`typing[${index}]: there is no shot ${span.shot}.`);
      continue;
    }
    const start = toVideoTime(window, Math.max(window.sourceStart, span.sourceStart));
    const end = toVideoTime(window, Math.min(window.sourceEnd, span.sourceEnd));
    if (start === null || end === null || end <= start) errors.push(`typing[${index}]: shot ${span.shot} doesn't show that span.`);
    else typing.push({ start, end });
  }
  if (score.screenSounds && document) {
    for (const window of windows.values()) {
      const activity = window.shot.mediaId ? screen[window.shot.mediaId] : void 0;
      if (!activity) continue;
      for (const event of activity.events) {
        if (event.type === "click") {
          const time = toVideoTime(window, event.time);
          if (time !== null) effects.push({ time, sound: "click" });
        } else if (event.type === "typing") {
          const from = Math.max(event.start, window.sourceStart);
          const to = Math.min(event.end, window.sourceEnd);
          const start = to > from ? toVideoTime(window, from) : null;
          const end = to > from ? toVideoTime(window, to) : null;
          if (start !== null && end !== null && end - start >= 0.2) typing.push({ start, end });
        }
      }
    }
  }
  effects.sort((a, b) => a.time - b.time);
  typing.sort((a, b) => a.start - b.start);
  return { effects, typing, errors };
}

// ../../client/src/services/creatorSkillAiCaptions.ts
var APP_CAPTION_ID = "creator-skill-captions";
var APP_CAPTION_PATH = `compositions/${APP_CAPTION_ID}.html`;
var isAppCaption = (overlay) => overlay.id === APP_CAPTION_ID || overlay.composition === APP_CAPTION_PATH;
var isCaption = (overlay) => overlay.lane === "captions" || /(?:^|[/_.-])(?:captions?|subtitles?)(?:[/_.-]|$)/i.test(overlay.composition);
function hasCreatorSkillAiCaptions(document) {
  return document.overlays.some((overlay) => !isAppCaption(overlay) && isCaption(overlay));
}

// ../../client/src/services/creatorSkillPackage.ts
var import_zod = __toESM(require_zod(), 1);

// ../../packages/shared-types/src/web.ts
var WEB_UPLOAD_CHUNK_BYTES = 64 * 1024 ** 2;

// ../../client/src/services/creatorSkillPackage.ts
var text = (max) => import_zod.z.string().trim().min(1).max(max);
var url = import_zod.z.string().url().refine((value) => /^https:\/\//i.test(value), "Use an HTTPS source URL");
var schema = import_zod.z.object({
  funnel: import_zod.z.object({
    stage: import_zod.z.enum(["reach", "trust", "sponsor", "creator_product"]),
    reason: text(500),
    bridge: text(500).optional(),
    metric: text(150)
  }),
  claims: import_zod.z.array(import_zod.z.object({
    time: import_zod.z.number().finite().nonnegative(),
    text: text(1e3),
    verdict: import_zod.z.enum(["verified", "partial", "unconfirmed", "rumor", "opinion", "prediction", "not_found"]),
    sourceUrl: url.optional(),
    publishedAt: text(80).optional(),
    onScreenLabel: text(250).optional()
  })).max(100),
  sources: import_zod.z.array(import_zod.z.object({
    url,
    title: text(300),
    publishedAt: text(80).optional(),
    retrievedAt: text(80)
  })).max(100),
  brandReferences: import_zod.z.array(import_zod.z.object({
    name: text(150),
    sourceUrl: url,
    logoUrl: url.optional(),
    colors: import_zod.z.array(text(80)).max(10),
    notes: text(500)
  })).max(20).default([]),
  footageReview: import_zod.z.array(import_zod.z.object({
    start: import_zod.z.number().finite().nonnegative(),
    end: import_zod.z.number().finite().positive(),
    crop: import_zod.z.object({
      x: import_zod.z.number().finite().min(0).max(1),
      y: import_zod.z.number().finite().min(0).max(1),
      width: import_zod.z.number().finite().positive().max(1),
      height: import_zod.z.number().finite().positive().max(1)
    }).optional(),
    show: text(300),
    hide: import_zod.z.array(text(200)).max(20),
    note: text(500)
  })).max(100).default([]),
  sponsors: import_zod.z.array(import_zod.z.object({
    name: text(150),
    confirmed: import_zod.z.boolean(),
    referralUrl: url.optional(),
    code: text(100).optional(),
    disclosure: text(500).optional(),
    review: text(500).optional()
  })).max(20),
  thumbnailConcepts: import_zod.z.array(text(500)).min(1).max(10),
  thumbnailHeadlines: import_zod.z.array(text(80).refine((value) => value.split(/\s+/).length >= 2 && value.split(/\s+/).length <= 4 && !/\d/.test(value), "Use 2 to 4 words and no unverified numbers")).min(2).max(4),
  chapters: import_zod.z.array(import_zod.z.object({ time: import_zod.z.number().finite().nonnegative(), title: text(120) })).max(20).default([]),
  platformCopy: import_zod.z.array(import_zod.z.object({
    platform: text(80),
    title: text(250),
    description: text(3e3),
    tags: import_zod.z.array(text(80)).max(30),
    pinnedComment: text(1e3)
  })).min(1).max(20),
  reviewItems: import_zod.z.array(text(500)).max(100)
});
function parseCreatorSkillPackage(value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    return { error: parsed.error.issues.slice(0, 5).map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ") };
  }
  const result = parsed.data;
  if (result.footageReview.some((entry) => entry.end <= entry.start || entry.crop && (entry.crop.x + entry.crop.width > 1 || entry.crop.y + entry.crop.height > 1))) {
    return { error: "Footage review ranges and normalized crop rectangles must stay inside the source video." };
  }
  if (result.funnel.stage === "reach" && !result.funnel.bridge) {
    return { error: "A reach clip needs a bridge to a trust or conversion stage." };
  }
  if (result.platformCopy.some((copy) => /\u2014/.test(`${copy.title}${copy.description}${copy.pinnedComment}${copy.tags.join("")}`))) {
    return { error: "Platform copy must not contain em dashes." };
  }
  if (result.chapters.some((chapter) => /\u2014/.test(chapter.title))) return { error: "Chapter titles must not contain em dashes." };
  const knownSources = new Map(result.sources.map((source) => [source.url, source]));
  for (const claim of result.claims) {
    const source = claim.sourceUrl ? knownSources.get(claim.sourceUrl) : void 0;
    if (["verified", "partial"].includes(claim.verdict) && (!source || !claim.publishedAt || !source.publishedAt || claim.publishedAt !== source.publishedAt)) {
      return { error: "Verified or partial claims need a dated source URL with a matching publication date in sources." };
    }
    if (claim.verdict !== "verified" && !claim.onScreenLabel) {
      return { error: "Uncertain, opinion, rumor, and prediction claims need an on-screen label." };
    }
  }
  return { package: result };
}

// ../../client/src/ai-video/agent/tools.ts
var MAX_STILLS = 12;
var MAX_IMAGES_PER_TURN = 24;
var MAX_FINDINGS = 40;
var MAX_FILE_CHARS = 2e5;
var AgentTools = class {
  constructor(deps, initialDocument) {
    this.deps = deps;
    this.generating = initialDocument === null;
    this.document = initialDocument;
  }
  document;
  playbookPackage = null;
  /** Shot timing the last composed sound effects were placed against; null when none depend on it. */
  soundsTiming = null;
  generating;
  changed = false;
  viewed = false;
  get needsReview() {
    return !!this.deps.requireReview && this.changed && (!this.progress.lastCheckOk || !this.viewed);
  }
  invalidate() {
    this.changed = true;
    this.viewed = false;
    this.progress.lastCheckOk = null;
    this.progress.stillsViewed = 0;
  }
  progress = {
    edited: false,
    built: false,
    checking: false,
    stillsViewed: 0,
    problemsFound: 0,
    lastCheckOk: null,
    titles: 0,
    scenes: 0,
    graphics: []
  };
  async run(calls) {
    const results = [];
    let imageBudget = MAX_IMAGES_PER_TURN;
    for (const call of calls) {
      if (this.deps.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
      try {
        const result = await this.execute(call, imageBudget);
        imageBudget -= result.images?.length ?? 0;
        results.push({ id: call.id, ...result });
      } catch (error) {
        if (this.deps.signal?.aborted) throw error;
        results.push({
          id: call.id,
          content: `Error: ${error instanceof Error ? error.message : String(error)}`
        });
      }
    }
    if (this.deps.requireReview && this.changed && results.length) {
      const last = results[results.length - 1];
      last.content += "\n[Production review " + (this.needsReview ? "pending" : "passed") + "]";
    }
    return results;
  }
  async execute(call, imageBudget) {
    const args = call.arguments ?? {};
    switch (call.name) {
      case "set_edit":
        return { content: await this.setEdit(args.document) };
      case "write_file":
        return { content: await this.writeFile(args.path, args.content) };
      case "read_file":
        return { content: await this.readFile(args.path) };
      case "list_files":
        return { content: (await this.authoredFiles()).join("\n") || "No files yet." };
      case "delete_file":
        return { content: await this.deleteFile(args.path) };
      case "check":
        return { content: await this.check() };
      case "snapshot":
        return this.snapshot(args.times, imageBudget);
      case "compose_music":
        return { content: await this.composeMusic(args.score) };
      case "read_source_window":
        return { content: this.readSourceWindow(args.mediaId, args.start, args.end) };
      case "read_speech_window":
        return { content: this.readSpeechWindow(args.mediaId, args.start, args.end) };
      case "read_screen_activity":
        return { content: this.readScreenActivity(args.mediaId, args.start, args.end) };
      case "submit_playbook_package": {
        const parsed = parseCreatorSkillPackage(args.package);
        if (parsed.error || !parsed.package) return { content: `Package not saved: ${parsed.error}` };
        this.playbookPackage = parsed.package;
        return { content: `Saved playbook package: ${parsed.package.claims.length} claims, ${parsed.package.sources.length} sources, ${parsed.package.platformCopy.length} copy drafts.` };
      }
      default:
        return { content: `Unknown tool ${String(call.name)}.` };
    }
  }
  async composeMusic(input) {
    if (!this.deps.composeMusic) return "Composing music is not available here.";
    const { score, errors } = validateScore(input);
    if (!score) return `Not composed. Fix these and call compose_music again:
- ${errors.join("\n- ")}`;
    const song = score.bed ? this.deps.media.find((item2) => item2.id === score.bed.mediaId) : void 0;
    if (score.bed && (!song || song.kind !== "audio" || song.generated))
      return "Not composed. bed.mediaId must be one of the user's songs.";
    const sounds = resolveSounds(score, this.document, this.deps.screenActivity);
    if (sounds.errors.length) return `Not composed. Fix these and call compose_music again:
- ${sounds.errors.join("\n- ")}`;
    const { screenSounds: _auto, ...rest } = score;
    const resolved = {
      ...rest,
      ...score.bed && song && { bed: { ...score.bed, path: song.path } },
      ...sounds.effects.length ? { effects: sounds.effects } : { effects: void 0 },
      ...sounds.typing.length ? { typing: sounds.typing } : { typing: void 0 }
    };
    const item = await this.deps.composeMusic(resolved);
    this.soundsTiming = scoreUsesShots(score) && this.document ? shotTimingKey(this.document) : null;
    return scoreSummary(resolved, item.id);
  }
  readSourceWindow(mediaId, start, end) {
    if (typeof mediaId !== "string" || typeof start !== "number" || typeof end !== "number" || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end - start > 120) {
      return "Provide a mediaId and a source time window up to 120 seconds.";
    }
    if (!this.deps.media.some((item) => item.id === mediaId)) return "Unknown mediaId.";
    const segments = (this.deps.sourceSegments?.[mediaId] ?? []).filter((segment) => segment.end > start && segment.start < end).slice(0, 60);
    return segments.length ? JSON.stringify(segments) : "No indexed segments in that window.";
  }
  readScreenActivity(mediaId, start, end) {
    if (typeof mediaId !== "string" || typeof start !== "number" || typeof end !== "number" || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end - start > MAX_SCREEN_WINDOW) {
      return `Provide a mediaId and a time window up to ${MAX_SCREEN_WINDOW} seconds.`;
    }
    const activity = this.deps.screenActivity?.[mediaId];
    if (!activity) return "That clip is not a screen recording with detected activity.";
    return JSON.stringify(screenWindow(activity, start, end));
  }
  readSpeechWindow(mediaId, start, end) {
    if (typeof mediaId !== "string" || typeof start !== "number" || typeof end !== "number" || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end - start > 120) {
      return "Provide a mediaId and a speech time window up to 120 seconds.";
    }
    if (!this.deps.media.some((item) => item.id === mediaId)) return "Unknown mediaId.";
    const turns = (this.deps.speechSegments?.[mediaId] ?? []).filter((turn) => turn.end > start && turn.start < end).slice(0, 100);
    return turns.length ? JSON.stringify(turns) : "No analyzed speech in that window.";
  }
  async authoredFiles() {
    return (await this.deps.workspace.listFiles()).filter(
      (path2) => path2 === "index.html" || COMPOSITION_PATH.test(path2)
    );
  }
  async compositionFiles() {
    return (await this.authoredFiles()).filter((path2) => path2 !== "index.html");
  }
  async setEdit(input) {
    const { document, errors, warnings } = validateDocument(input, {
      media: this.deps.media,
      maxSeconds: this.deps.maxSeconds,
      exampleShots: this.deps.exampleKeyframes.length,
      files: await this.compositionFiles(),
      requireFiles: false
    });
    if (this.deps.storyboard) {
      document.storyboard = this.deps.storyboard;
      errors.push(...voiceIssues(document));
      if (this.generating && Math.abs(documentDuration(document) - this.deps.storyboard.seconds) > 0.12)
        errors.push("Match the approved storyboard duration of " + this.deps.storyboard.seconds + " seconds.");
    }
    if (this.deps.creatorLayoutSourceId) errors.push(...creatorLayoutIssues(document, this.deps.creatorLayoutSourceId));
    if (this.deps.creatorLayoutSourceId && this.deps.speechSegments?.[this.deps.creatorLayoutSourceId]?.length && !hasCreatorSkillAiCaptions(document)) {
      errors.push("Create the AI-designed speech caption track on the captions lane using the supplied word timing. The app does not add captions for you.");
    }
    if (errors.length)
      return `Not saved. Fix these and resubmit the whole document:
- ${errors.join("\n- ")}`;
    await this.deps.workspace.writeFile(
      "index.html",
      compileDocument(document, this.deps.compileContext)
    );
    this.invalidate();
    this.document = document;
    const text2 = document.overlays.filter((overlay) => overlay.lane === "text").length;
    const scenes = document.shots.filter((shot) => shot.scene).length;
    this.progress.edited = true;
    this.progress.titles = text2;
    this.progress.scenes = scenes;
    this.progress.graphics = document.overlays.filter((overlay) => overlay.lane === "graphics").map((overlay) => overlay.label);
    const starts = placeShots(document).map((shot) => `${shot.id}@${shot.start}`).join(" ");
    const lines = [
      `Saved and compiled: ${document.shots.length} shots (${scenes} designed scenes), ${documentDuration(document)} s, ${text2} text and ${document.overlays.length - text2} graphics overlays.`,
      `Shot starts (frame-snapped): ${starts}`
    ];
    if (warnings.length) lines.push(`Notes:
- ${warnings.join("\n- ")}`);
    return lines.join("\n");
  }
  async writeFile(path2, content) {
    if (typeof path2 !== "string" || !COMPOSITION_PATH.test(path2))
      return "Only compositions/<name>.html can be written.";
    if (typeof content !== "string" || !content.trim()) return "The file content is empty.";
    if (content.length > MAX_FILE_CHARS)
      return `The file is too large (limit ${MAX_FILE_CHARS} characters).`;
    await this.deps.workspace.writeFile(path2, content);
    this.invalidate();
    this.progress.built = true;
    return `Saved ${path2}.`;
  }
  async readFile(path2) {
    if (typeof path2 !== "string" || path2 !== "index.html" && !COMPOSITION_PATH.test(path2)) {
      return "Only index.html and compositions/<name>.html can be read.";
    }
    if (!(await this.authoredFiles()).includes(path2)) return `${path2} doesn't exist.`;
    return this.deps.workspace.readFile(path2);
  }
  async deleteFile(path2) {
    if (typeof path2 !== "string" || !COMPOSITION_PATH.test(path2))
      return "Only compositions/<name>.html can be deleted.";
    const users = [
      ...this.document?.shots.filter((shot) => shot.scene?.composition === path2) ?? [],
      ...this.document?.overlays.filter((overlay) => overlay.composition === path2) ?? []
    ].map((block) => block.id);
    if (users.length) return `Not deleted: ${path2} is still used by ${users.join(", ")}.`;
    await this.deps.workspace.deleteFile(path2);
    this.invalidate();
    return `Deleted ${path2}.`;
  }
  async check() {
    if (!this.document) return "Submit the edit with set_edit first.";
    this.progress.checking = true;
    this.progress.lastCheckOk = null;
    this.viewed = false;
    const report = await this.deps.workspace.check({ signal: this.deps.signal });
    const findings = collectFindings(report).filter((finding) => !isExpectedFinding(finding, this.document));
    const frames = report.browserSkipped ? [] : await this.scanFrames();
    if (this.soundsTiming && this.soundsTiming !== shotTimingKey(this.document))
      frames.push("[warning] sounds-stale: shots changed since compose_music placed the sound effects, so clicks and typing no longer line up. Call compose_music again with the same score.");
    const frameErrors = frames.filter((line) => line.startsWith("[error]")).length;
    const errors = findings.filter((finding) => finding.severity === "error").length + frameErrors;
    const ok = report.ok && !report.browserSkipped && errors === 0;
    this.progress.problemsFound += errors;
    this.progress.lastCheckOk = ok;
    const skipped = report.browserSkipped ? "Runtime, layout, contrast and frame checks did not run because of the lint errors above. Fix them and call check again." : null;
    if (ok && !findings.length && !frames.length)
      return "All checks passed: lint, runtime, layout, contrast and frames (no washed-out, blank or frozen scene stretches).";
    const shown = findings.slice(0, MAX_FINDINGS);
    const isError = (line) => line.startsWith("[error]");
    const lines = [
      ...shown.filter((finding) => finding.severity === "error").map(formatFinding),
      ...frames.filter(isError),
      ...shown.filter((finding) => finding.severity !== "error").map(formatFinding),
      ...frames.filter((line) => !isError(line))
    ];
    if (findings.length > MAX_FINDINGS) lines.push(`\u2026and ${findings.length - MAX_FINDINGS} more.`);
    if (skipped) lines.push(skipped);
    return `${ok ? "Passed with warnings" : `Failed with ${errors} error${errors === 1 ? "" : "s"}`}:
${lines.join("\n")}`;
  }
  /** Whole-frame defects in designed scenes (washed out, blank, frozen), which the check can't see. */
  async scanFrames() {
    const document = this.document;
    const scan = this.deps.workspace.scanFrames;
    if (!document || !scan) return [];
    const { times } = frameScanPlan(document);
    if (!times.length) return [];
    try {
      const { samples } = await scan.call(this.deps.workspace, times, document.format, { signal: this.deps.signal });
      return frameScanFindings(document, samples);
    } catch (error) {
      if (this.deps.signal?.aborted) throw error;
      return [this.deps.requireReview ? "[error] Unable to sample the rendered frames. Run check again." : "[warning] Frame scan unavailable."];
    }
  }
  async snapshot(times, imageBudget) {
    if (!this.document) return { content: "Submit the edit with set_edit first." };
    this.progress.checking = true;
    const placed = placeShots(this.document);
    const total = documentDuration(this.document);
    const lastFrame = Math.max(0, total - 1 / this.document.format.fps);
    const requested = Array.isArray(times) ? times.filter((t) => typeof t === "number" && Number.isFinite(t)) : [];
    const stillLimit = Math.min(MAX_STILLS, Math.floor(imageBudget / 2));
    const at = [
      ...new Set(
        requested.map((t) => Math.round(Math.min(Math.max(t, 0), lastFrame) * 1e3) / 1e3)
      )
    ].sort((a, b) => a - b).slice(0, stillLimit);
    if (!at.length)
      return {
        content: imageBudget < 2 ? "No room for more stills this turn." : "Give at least one time inside the video."
      };
    const { files } = await this.deps.workspace.snapshot(at, this.deps.snapshotDir, void 0, {
      signal: this.deps.signal
    });
    const byIndex = new Map(
      files.map((file) => [Number(/frame-(\d+)-/.exec(file)?.[1] ?? -1), file])
    );
    const images = [];
    const missing = [];
    for (const [index, time] of at.entries()) {
      const file = byIndex.get(index);
      if (!file) {
        missing.push(time);
        continue;
      }
      images.push({ label: `Yours at ${time} s`, data: await this.deps.encodeImage(file) });
      const shot = this.document.shots[placed.findIndex((entry) => time >= entry.start && time < entry.end)];
      const keyframe = shot?.refShot != null ? this.deps.exampleKeyframes[shot.refShot] : null;
      if (keyframe)
        images.push({
          label: `Example shot ${shot.refShot} (matched to ${shot.id})`,
          data: await this.deps.encodeImage(keyframe)
        });
    }
    if (this.progress.lastCheckOk && images.some((image) => image.label.startsWith("Yours"))) this.viewed = true;
    this.progress.stillsViewed += images.filter((image) => image.label.startsWith("Yours")).length;
    const notes = [
      this.deps.exampleKeyframes.length ? `${images.length} images below: each of your stills, followed by the example frame of the shot it answers (when it has one).` : `${images.length} stills below.`
    ];
    if (requested.length > at.length) notes.push(`Only ${at.length} stills fit in this turn.`);
    if (missing.length) notes.push(`No still came back for ${missing.join(", ")} s.`);
    return { content: notes.join(" "), images };
  }
};
function isExpectedFinding(finding, document) {
  if (!document) return false;
  if (finding.code === "duplicate_media_discovery_risk") return document.shots.some((shot) => shot.fit === "contain-blur");
  if (finding.code === "escaped_container" && finding.selector) {
    const id = /^#shot-(.+)-cam$/.exec(finding.selector)?.[1];
    return Boolean(id && document.shots.some((shot) => shot.id === id && shot.camera?.length));
  }
  return false;
}
function collectFindings(report) {
  return [report.lint, report.runtime, report.layout, report.contrast].flatMap((section) => section?.findings ?? []).sort(
    (a, b) => a.severity === b.severity ? 0 : a.severity === "error" ? -1 : b.severity === "error" ? 1 : 0
  );
}
function formatFinding(finding) {
  const where = [
    finding.sourceFile,
    finding.selector,
    finding.time != null ? `@${finding.time}s` : null
  ].filter(Boolean).join(" ");
  return `[${finding.severity}] ${finding.code}: ${finding.message}${where ? ` (${where})` : ""}${finding.fixHint ? ` Fix: ${finding.fixHint}` : ""}`;
}

// ../../client/src/ai-video/agent/finalDocument.ts
function finalAgentDocument(document, files, media, maxSeconds, exampleShots = 0) {
  const result = validateDocument(document, {
    media,
    maxSeconds,
    exampleShots,
    files: Object.keys(files),
    requireFiles: true
  });
  if (result.errors.length) throw new Error(`The finished edit is invalid: ${result.errors[0]}`);
  return document.storyboard ? { ...result.document, storyboard: document.storyboard } : result.document;
}

// runner.ts
process.env.CLIPPSTER_FONTS_DIR = path.resolve("../../client/src-tauri/fonts");
process.env.HYPERFRAMES_NO_TELEMETRY = "1";
process.env.DO_NOT_TRACK = "1";
process.env.HYPERFRAMES_SKIP_SKILLS = "1";
var main = async () => {
  const projectDir = path.resolve("studio"), read = (n) => JSON.parse(fs.readFileSync(n + ".json")), write = (n, v) => fs.writeFileSync(n + ".json", JSON.stringify(v));
  const ctx = { ...await ws.initWorkspace({ projectDir }), media: {} };
  const media = read("media");
  const linked = await ws.linkMedia({ projectDir, items: media });
  ctx.media.m1 = { ...media[0], ...linked.linked[0] };
  const op = process.argv[2];
  if (op === "start") {
    const plan = read("live-plan"), settings = { ...defaults, voice: "off", style: "gaming" };
    const files = [];
    if (Math.abs(plan.seconds - 30) > 0.05 || plan.beats.some((b) => b.kind !== "footage")) throw Error("plan failed source/duration check");
    const board = arrange(plan, settings, files);
    write("board", board);
    write("brief", { format: { width: 1920, height: 1080, fps: 30 }, music: null, storyboard: publicBrief(board) });
    write("state", { document: null });
    console.log(await cli.ensureBrowser());
    return;
  }
  const state = read("state"), workspace = {
    writeFile: (path2, content) => ws.writeFile({ projectDir, path: path2, content }),
    readFile: async (path2) => (await ws.readFile({ projectDir, path: path2 })).content,
    deleteFile: (path2) => ws.deleteFile({ projectDir, path: path2 }),
    listFiles: async () => (await ws.listFiles({ projectDir })).files,
    check: () => cli.check({ projectDir }),
    snapshot: (times, outDir) => cli.snapshot({ projectDir, times, outDir }),
    scanFrames: (times, format) => scanFrames({ projectDir, times, ...format })
  };
  const tools = new AgentTools({ workspace, storyboard: read("board"), requireReview: true, compileContext: ctx, media, sourceSegments: { m1: read("labels").segments }, maxSeconds: 3600, exampleKeyframes: [], snapshotDir: path.resolve("stills"), encodeImage: async (p) => execFileSync("ffmpeg", ["-v", "error", "-i", p, "-vf", "scale=800:-2", "-f", "mjpeg", "-frames:v", "1", "-"]).toString("base64") }, state.document);
  if (state.progress) Object.assign(tools, state);
  if (state.document) await workspace.writeFile("index.html", compileDocument(state.document, ctx));
  if (op === "finish") {
    if (tools.needsReview) throw Error("Review incomplete");
    const files = Object.fromEntries((await workspace.listFiles()).filter((p) => p.startsWith("compositions/")).map((p) => [p, fs.readFileSync(path.join(projectDir, p), "utf8")]));
    const doc = finalAgentDocument(tools.document, files, media, 3600);
    await workspace.writeFile("index.html", compileDocument(doc, ctx));
    write("document", doc);
    write("files", files);
    return;
  }
  const calls = read("calls");
  const results = await tools.run(calls);
  write("results", results);
  write("state", { document: tools.document, changed: tools.changed, viewed: tools.viewed, progress: tools.progress });
  for (const r of results) console.log(r.content.slice(0, 330));
};
main().then(() => process.exit(0)).catch((e) => {
  console.error(e);
  process.exit(1);
});
