import html from './index.html.txt';
import css from './app.css.txt';
import app from './app.js.txt';
import iaApp from './ia-app.js.txt';
import imagesApp from './images-app.js.txt';
import peopleApp from './people-app.js.txt';
import phoneApp from './phone-app.js.txt';
import carteApp from './carte-app.js.txt';
import bilanApp from './bilan-app.js.txt';
import duoApp from './duo-app.js.txt';
import ensembleApp from './ensemble-app.js.txt';
import calendrierApp from './calendrier-app.js.txt';
import triApp from './tri-app.js.txt';
import seanceApp from './seance-app.js.txt';
import { toolbox, mcp, assistant, access } from './ia.js';
import { hook, syncApi } from './sync.js';
import { relay, picture, setPicture } from './images.js';
import { offersApi, offersTick } from './offers.js';
import { copiesTick, copiesList, copyOf } from './copies.js';
import { me, farApi } from './far.js';
import { phoneApi } from './phone.js';
import { ensembleApi } from './ensemble.js';
import { seanceApi } from './seance.js';

// le pot de popcorn, coins arrondis transparents
const ICON_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAgAAAAIACAMAAADDpiTIAAAAk1BMVEUQCx8QCx/7+fn77L/78M76vAH6sgH76LH58fj7wwL79N34pQL75KH71AM4Amz79+305vZqC6N6E7RbBpP6349KA4KnHvj7zAOLHsfzlQKYEPZ0At7613qHBuz60WT5yFMvBVvYyeCeMtj6w0HWZPq6QfX6vS/t1vLmiPpOG2omDzv5tR6vh7mBRqB4QUqlbUHJhxspsi9RAAAAAXRSTlMAQObYZgAANj9JREFUeNrs0gcBwAAMw7CUP+lR2H+RKVi5q9Gm8pu8POjAesV8xXy5L/flvur3y33Zj4D9CNiPgP0I2I+A/Qj4T4D9CPhPgP0I+E+A/Qj4T4D9CPhPgP8E+E+A/wTYj4D/BPhPgP8E+E+A/wT4T4D/BPhPgP8E+E+A/wT87L8AAMB/AvwnwH8C/CcAAAD8J8B/AgAAoOi//CcAAAD8J8B/AgAAwH8C/CcAAAD8JwAAAPwnoAKA/CcAAAD8JwAAAPwnAAAA/CegCIAAkP8EAACA/wRUAhAA8p+AXgACQP4T0AtAAMh/AnoBCAABAID/BAAAgABQL4A5NS3snYnO2jgbRtWUv2H4EMF2UlEJkQT+gmxi6P1f3fj1kzcJIaR0BqrC+HSD0af1HC9ZxxRaC2GF0oV5iQKCsgditN1+b9iurDb/pQCCfXivwRdR/CcCCBi1beyvCK5gK4sQwPujSTXb70ANbJUJAbw3Rjr9cC8vqBtY/ZmTwIP8Bwo//Mm+kKuqLA/L5fJQVpUVQkjpE9B/ZgGPCCCgMfxJf1VOo5ZlWQklpJ8FdAjg3f07/csomTYFTOnjoRJcQAjgPSkw/UtRHaKEiEACooMV2AroEMA7YrbwL8vGOfvnb5XAbrAIAbwhq8b/FNKvmEalwAGBCQG8HYr8O72Hm/5RgJ8ExJ8XQDD47yjq7X8ZJWNElfIF6D+ugKDw3yHhv4pmSctsUjPj/zpLrC9AhADeiwL+bWfL5/R/ZqgBZ58oMQUUIYC3QpF/KQ5Oe3f01/rBzJNUijaCWQjgnTCrLfmvIgxz6PcBAHxBAgeBNSAE8EZoTABlUo/yWW281v8ZLaAA7AOlcOBmoRDA66PqHcCsBro7458/UR2l4ktDjpUqQgCvj9zyBMD+bzCh6UEogQTQgNQhgJffAmALOOYf+CNCmylKoL1LQJgQwEtjvH/r5Y/6RwBVljUJ8F0CIYBXpnD+pbLN1n+0gElSLTJhHUJRBihAhQBePAChqjqA+CcBzKqqXNJtAsuyskrV+0EVAnj5AOq9fxzH44tA4uQTFEFpVb0dVCGAVw5AcADkf3QOuLhY4GIoLRcQAnhVCtkGEM9jYvRAsPVPBSytwF5QhwBeFOMDsH72n8/nowHMetCdQrwMFCGAlw4A+scLmFxCBTgsbhkWIYAXRVAAap2m6TxNRwuY9Hvws8BBCV+ADgG8JhkFkJ3Xm42LgOcAbmAczAIVFgERAnhJjPIBnDZ5TgnMibsLwBUiiwKKEMALoulSoFKZ3u1yR50AAri3gFIJKkCFAF4OI7bblZ8BipNz71iv1+kvF4ApQIQAXg0jyb90/m1VJpEnmdBeEAHcBV0g8FOANCGA34YxhXYo+qsw5p9eCMTtoMqW084TQcksvnMKiP3vCa8BOgTwOyi0XeHVLf8n8EYPq7T5R/6lVKqCfjAjJvH85wHEgD5afyiYhQB+y/uboP2arfi1COR3P/5F2bU/AbgsFI+5B/ixSlEBKgTwVIxakfyOcabTQPELD4T7DaA9RJf2G8l36AfzuMooABECeCJ61RcP+hXcuxKbLTaAZeOf1fcLiPH3gHqcP059ACoE8ESMdjP/pfzVBd0MtnetBIL9T2v9k6Gh7iuYAHztMifo9GGVZSGAJ7+8jeiplw73V78D93OZufN5sAr+MfoHC5jEab7b73d5GlMCLXOQ0gnkMAM8Ew39XflyiDaBOxYCgQ3goV78bx7mpftvDft00pHP/kMAz8WsemMftkWX6wa+f5Xm58+DKZuM3gs+mR+/XbBz7rv2U7qEtE7nYRP4NLRf+5ux38iX1trKY60QQjUZcAJfR2/SKXAGqEyu/cet/zWL/wDuUxqz+5T0O6gAGw4DnzX8WX9HvrT0Fr9pxEzpdX5WUgSdBMaf2ci2/DTAxb3gcZdJDvfgCxcA+/Cf57kvQPkAshDAU1b/C/2yKg+1d6Z5nZ8VnAAa+Hr7Cq3gFWDi6NsHnzes/wtDCRzhf+1Gfw4269xvAWQRAnj09N8M/8b+EuqjlsTB92lXsrcS3HIiO08DsPmef5r/2X63gJzcQz4HcEYAJgTwUCz8d/QfvPwkusBfv6F/KIJlZZHA+HNbCCCjADD0ByD/0P+/Gl/At33OsP+1fsJBQAjAtsMf+pdOf/IT3I9UlneEt9/taVwAQmT1zeADzOMc/mH/r79QAE0BO7K+c3/vHOQ/rci/kDoE8BT/GP6k/6b0y9e5LSvBCaCA2wHcPr87/2j873fe+L4OgMQDDsAiABMCeJJ/IbaHK/2zLr0gSquE43YBRkofQDqH72s2zQQA/cT++OXjuLugMwGocFPow/3z9F91J3++bNd/bHPWTaDqFDB0LCDwPFCazgf9p/OdC8Cv/zvYB/t982lHH7EDePgxQAhAwT/p716wZfu3H99nolIoLmDo7a4KAdCZfFbekDrmx3oHyOIH8BPAxvmnAB45AYQAdHf6r6Y8/HHVZoxJk0B0sE0BW/mpT+YDsOnakQ5RbwH2cD/s3x8C6AUCMCGAh2G2jX9cr2Mw9u9MYImNgC8gu0pMCv88kD+mv05gveEAbrDj+f9U+1+Eh0Mfx6oz/kv2z6P//gSmXMDAIlD4ALJNfU6nkwA14dQe/Rbg2Arv2Yf/DY//LDwe/jhEu/xL+L9bPxgoQPQnGcEPhJF/LOYEffd2d3QSsPVfHwjAfTP8z4tFph68AQgBFDT+MfxF+/7++/VjEuiuAkNPbysfgMY53R3gT3B9PB537P98csLznH8K14DONPxxDtCEAB7+P28gQfB///CPewVEpVIKO0ExsAYolZ0xAfTgeb6Z8vVicTrnrJ7Inf5n+A8BqNZ/FY1P/7HHf+h8x+e6gCrjAnR/ocEjgRjYxMhu/7Tw6NP5/ONH/uN8PukF9JN/9UD/IQCzbQKwCfu/5R74AGLQKcCT2OzGFLDAFKBpyzdo/3jkg73zgsiyRYeMUA/f/4UAeAKQQi6T2eXyH7f+x2kLSA78VsfrXQAFoBYnbPv69gno35xb5fiXIf2PfV1wCMBsefyLsrf9ixEA9N9fQHNS+GoX4APIFud2Cjjuj/4v2Gf/2SDKl6XDy6Ifi/rK/qu+f8Bf7i/A8hzQH6va7wKogKE5AP43+QlDXjvjffvq0S+MDwGYFfsXy6jxD+4OAHABSalQwPXBeiaUL+CU+wKuT/a44a8h3HwyBTVAQH62eLz9EIBm/4qf2Gj9/zL1C1wiWx8JCHOrAH3OPbsGHO/lp3qvX9R9FgtNFIV5iv0QgOQjQEwA8O9dXnid3LkVRAE4FBy6YGuU8BP7ghLYtCeFcLD/w+ln/88nBIAVAP6zql0AelLj+XqTE5t0Ho83wG9yU/UUkH26UQAnAPzYz88a+n+j/xCAxvNaSolD4sT5CaArdBKvdx/fWo55OtoAnuucVXUAaiC5ehVAA6fT2XOiEz0ZUNnTZvsQgDFaK2eGpGtdGNVMAMmMuJznJ3EO+x8ADaxHEkABszJDAWJIpVZIgA/zC6LVr5601wsBGK1W2+9/s3e+y23bShSfEeGghjGhJUJNMoMBZPOWtkQx6fs/3dUuFsCSIinFnvZLce6kybXjNPX5cfGPe8D0J/V/XADILVvMS+no4X+KojJg1ggQoIZmAdxLXgQIgQRBrP3NP/T4FwBOx2T+a1ZaAgxT/7WuTJ+sn+hHK6sU8Mne8kwEqAEBwDIzDZUiFmkqwHX52P4fGf0LAMdhan5u+0afzjX6P9unlXt1MgFP0LKJ3k/e8aTF4HlPewHYOg7/ukmc0OmAzzvf6PmnFvoFgOM07YGUu773MAIIDkDlyf8vE8WxwFLUv54oAPACjlKmc8oR2U0ZgJd7SHtyvwDwz6c97JLo8b/orQ4FIJno0X3eqMUhQAKq+Re8AwBxA496BlF//vm9mY4Fp9MBNnn+KfMLAIeQ9DTn/hbVgIZYAHRQZZP/D1MlAozUcwqzgC2VgNw8TBxs/81RvgAQxn7u/nYkqr9DPfJfmtHT/3jRBAH4fK/nCcCl4JAOcK4Y2J4KAP/aUW+2nx56fC4HFCz/9wGAcwAgden0zP9H8p9+xQho1wD4ygggBuJw8C8lvBYAjlf2b4fz+eXt+bmu6xDzcR5wZ/6sRMX8d9Skk2z/1nXgPSMAEbByYQyoCADSlkQI/DtFoADQTMMeXs8U81IzvZyHr1/PogoAmNillQf/x9Yag59ybSSAikCnl0pAhQBEZQziWLA7/eb+5UW/NVMsAJyGcdjDdwh7qHPPB9P5eMYCYEj2Rwbg0Rn2aBufJgOhBOilEjDAC/xQb0Dn87AFDlIL+e/c+XVohteLgOXheCoA/E7WW2725/Hs3H2BqjTsAJgoaNSm0d8bxEInmfby8USA1wsEyOMRw2WS6OJXVgWOd25h4UZS0nAoANw7/SP/MZ1/1O2NzpPy8a82UTgFQP+tnPqvtXskAmgMmCfgDLEyvMkUA4W2QXcTcNrGFWxOJGxOBYDbYs9/Q83+02ZvmYWWaZM6d8Mi4OHRRChG5hqcCGAJ6ICIrESLVJvZYJG3MyxD7ibg9P3PWMRw1RIyaG6PHgWAbfJ/2/Bmf27+2LjLD5vkOujDM5KmhgkARkAoAZ4DkGmRCkVjDQuTgSiROBW4PQ844LOPOXXPf+Dt4cjAzWVkAeCYp3/Q7D9t9pWg7Bg+9RZ+xghGXYka6jeNFXyLmCRtLAGWw2GitKAvjIoYUJRIImB3uh0vv4XJa9QLXRpaOoNWdcj+Xzf7SlRyzCah/6ZSNXnPTZwwIN0DAuCD6cl8UiVAi2kiLE9ou7qMgTPEAZsVMsQveMC0KwDc0esFeiP/k/1z/juSlepqqcCmiprJXQDonTZzyi+S44+kgIBSPEhipcurgecfxq/R/eH12wAEHAsAy9qlXj/yn+zn/jMAyH1vq3ozEwrG1wqayVoz77+WU3EEEIJNJuC0Fi4NAPNZROg6gK/bnQoA6xMA3uxP/ksS9z8BYCsc9pcImM4cqezPSWs5p4wAbEMPza1BoLmMYdCsprio9ezyhccCwM1u/2mv37L/3kluP0lNCJAjApakg9YQCEESDesgnQ+W3A0b/FsIMSohali5KaAAsE/rf9brN//8m+i/hbF/MRcyT+k+QQApjQMpSGLByQOuYK4vFwgvnV++8lAAWG323W3Jfyr/C/5jYo/E/Od6OgWYJ2DFfZQmrbWPUffQduX2zyOUsIr7nyQAnoUxoACw/5P8H/7g/mdd+e8EeT9vfwLgPgJ01K3uoXpYKwGYKjdUApvSJh2qVdXsCwDrzb5pAqBo8F6cAHqrwH/Q1P4kcT0IfLQApN4BNggcZg8BYA9T8iCSvIUht1A9jiUockZHivuiXt9Z/8k/8h8f/ov7dwGQCPiU/0TAcv/YYRtumJ5bVGpjdLPHDcHtqQAwVer2f65BK/4jAN6Q7yv2EwCTQeBDAORPAgDPzUVzl8A38Ypxa63R1wCY/b6ZPRQoABziCRC1+q37bx36P7/85xL3DwJrD7+OmpSA43QL+Dt2rG4HDJXVVwVAwgsmWAMmwfQFgCbFPa34r7n/aP/K448S9w4CGhyy4cHF3WPJpJmQgBd6SaiZ+A/2D+eX52clrZsgpSu1Ab2dQxE4FgC4drQFEBfQcun5NxZU49C/4j5J3EeA1sa1fewn7ryRHIHrN4fVMNNDjP3KzZkuqaq1HQ8olVLhqBJOBmEv+VAAyDrF+x6e6yv/9bX/6uI/iNu/TsAqABqjBHgnce/yLH7mxVERx4DD5AigOWcm8QtlhKBCcPATtUIC2AyiAHB8TXlf2X/NxScAFfofRwC1JnHPPLAl95MABzveQY5fF2pATJM6jq8XxAKW7imRfGLJT5fVy2QjqQDQfN9R4i98767N5wA4g94jAWT/JwCwxvGnn3WRdrrSE/9RGmykMWA/qmHbQYHyCRR9/XQlicdC/DipALCNeU+s1XOq6L9Vt6Z+TGKOAPTdBhk/vfQzM2ArncXmixmAJtcwHACUEPD3vzrAuEqiGPhGUgHgtEMA6H7WZf8NDQDr9q8DIAMA2X8Qs583Ejs58R+l8yRgO0ZY8E51zbzX6WNUA87NaAwoANDdbAqskrPu4z9pACCp3waAlYAg8B8UAXgAXRMwWTIiADgLOOUd4N12YP5rktTOO02DAUnCJALWPAUA0oHyXl5UVc34H9y3KCfSClDdIZE0A4Bzru+8Q7XdxXL0HxURsJIDQK+fS1kRADsOQHMWVGO4WuDLTdeSugFiCgCkYwQAbIqeGxC9xGN9H1KeWgP+0+z/AwTwMcDAvu4mqhbaXSCYEmCY/cSgAQMpAD4BgHE1spJXg0b/FEuJSdLGbEc3CBcA0P9B8E4/kjbadD+SdCwA6nMAGKnyVkKCoLLdhICO2x8B0DICcGAA7M9aXy8zfZhRGi5rbTMHQAGgksx/knY/sroNnf+oTwGgKzI920+/VCYjgAQ4PbLfOSwBZg6AXwbg4L8dBxesAY4+gp9zrgBw9RIFAaD11P+Wb9LFKaC6WzMAoP3B+LnrpU3PE0V6ze0HWWMiANvREDCgtblUON+i8B5p+ihdNedhFVEmgZO7GQf0n2Zasd62MEdPUtfzP3Qybg3fMwuc7/9jCCjHa4BjjiYAztA0ngCgS0WO1oG59Du9T7HyEErSeofy4WoJ+OqyDJzcyzVgebZchkL/aGXmr/yvYfZmvW+9twYaBG4CIJYPkRIChgHQ88d/HgBieE+XCZDv+FOf7xTi9wj/hK8+FAAodq8hAPhgSyL/SQYB4I5Vjk7xUL2Tdb1KQPZfzYoQqPocKTSy34dJwBUAJwgu+unQeuZ4HzRCAErAV0gXPRUAMEcDgt9DCJQF910UbPu20f7ghwAAmFmyHSUCAwqdHFcBMSZATb0XswhsRP8lBgp57j+UeGP0QBdB7ZKLGCH7t2/R9jVdAAgFoBwGgf0DtQMlAByTtXQxM1XkfmTfpuLzg4xAKzaLJUCwvqFrqaBIAK0EW+uS/QSA2SMA2PBLCBzC3YJY9m8A4H6F6lEAOA3p8nccA6zBaRQKAfDofwLAQ79lcslO3U8MmJr7n1UJ/rFVBNRGf6GzwS5S6QkAa850Eyi+3fV9f6JLZeBOIT8iINYDoIk+0HqPK4hjeSEEs2DJf7qdlebORIBtqQAQAG6TAKhVWh7OBAL7TMC1/2JdiQBLp8Md858AGBIAQMArbgecwp1CMBHs0GrUr2PHiMAJwN/of/NffyWM0qCoHRSzH/c/wzaJT3fxdE8jAGyaAtSq4/ZzTQiYeCvuEa0vfAaA/G8RTGu/Ulw0EgAINEgAXhr3CxgmwaXRx184Mwzutx4ulwP/T/91AI6vKQwQH39MgqxxLS+kCbfxuD4NASi94f6nUFAmYiATID4kKgI4DQhzALoqLMwBzsfjMROACMCpwGkfEPj56290ny6NBgToOnm8X4j8/48D0FD1Dy+DbweIZosxYFW67wnL/BwA7Y+p/UlEgK0/AYBAyDbmCSPl4uMPckYKpS65Py9nyKvN4XFEAN0kAoSgIhN4xRDdLkX+/6cBIP/pVdDzC0SzRcfoQNjAUPDESsDjBQCFqm30nzJhSaNMaEk4faIE1DAE9eg+zU1Mig2CBEEKEGQEHBtCAFy//PNCQr5kKMWPHv/znUEND4N8vdjPguCkTOf1ePAW6oGHMxqDAAilnxgWY+Uw0K4m/z9RAixs4vokWzE6/sDosJQahAQAAvt8n8jXQ4BifJHwvvQGMv+3KQwwvQ4YYr+sFvWGSWkPqwAUTg2i/ZQJ3X1jDFAJEJ8AAFSLSwHwSYbe7iU+8EX/l20uAlva2Dxi1T+C+yiEAoW3y5Tu4GPwf0dhgJgFy+w3YL9E98eHNJXGh7o2I/+/tVZX2E2g3TeeC+8/AwAR0JH/eMijLxp1ikMK2Fu8bnbtJb/ThYoj5UaXhJADD4PELCCyP/lvqjof0XMEagXq4sQQ7Pcy7w3UynSJgKfuE/YTARvbepILh/maKEiZMXXqFLyv26cAcHrN/p9ZFGB+V6vCru9J71f+hWTP/zcNX5ykauUe40ywF58GoFZgsxASqhIhYJAAQgCUCLgrTL4AsPtrHAaE1Zs9/hoe+uy+4oL/u3H5+W9FPbWtNpGAlQqgBJ0D3ZgG1qNXBr2zuQwwBOohEbAtANzSMc//BjKYqn+Y/lWs8VvNqW6fov/+ykHozJCPIQ7UqhVvk1YAqEfaKGk5AbHJgwigmeChAHBnGiiFAalY/an+i83Njt8+Pf/z9tX6EUYAr1atT1qtAEyApXQOAeCTAZGiw7a3+70KAE30H9JA8+SPOr+MWuv4pWc8zf+WJvlK+q419/hPuvVbWRUwzk4QqMRoGnAoANwqADj/2zUvyX995f/as1kBAI8XkcUzWhje1ZLuYoUWIpJGAVSKjKiHWAKaAsCajjENthk2f4DRVX78rSX/yZIl9V/Q/1aJ3xQZySd3tLK8jxbajbAcgUhAGgRWFwIFgO/R/wZvg0j+87bPdfuFMgEArT7kP7qvpMXNfQ8x8xcGlg6K4YNXRaByljNABAzxbPBYAFg7AyYA9md0WkiZ+771uv1JyvYPj9/MB/2H3g8IBEnqvaw3N/+tvAhIN0FAVpV62RMB2wLAsnY4A4QC8EJZQPn5t7ftJ6nKmEp97PHfiBQIwV4kNXV97x8BBGhHCFxFBqy2/RcATvH9r/2A33DuvxP1ON5VVEHiSpVQHxz/N/XF/qcZdbIWdygiYD0SgJp0jK+MAQWAIysA5L+5COz3hvyvriXGQjQ+Vv6rfvoiWULA1up+BER4Z5W3i8qX/WKAaAEgBynREgBP/tn4HwuAqJYB4Df6fOz510/TNBjGgGcEVLcOiYx3oBEBDQGwPRUAFqcA9AIw3fnMo5/pgoW7tWDVLBs0/Ftm/0MKAyEKvjy1tbr/XRHvsoiA4SttCBcAVtIAKQkCANDs7idfgf2ThOBbCMR/4tchC+NPjwHYGNZk9pDEGPCKIKIfgbNr7vAPa0cIGGMuANBewKEAMK9DegVYKCwANl/9EvyXE1WfFPdf5uL/MFF8ldjSFHRV4Zyoav2EAH3eFwDuioNsMAqE/Hcob7L/8wx8kIU8AKg+9RisvEiqqK6sKfyJPnSvxDYmWwC4rT0VgD1FgbCWq4pmhVnkP1pIcHyAgjxtc7zDgAggZQBadd8fqkRtscvXs3YhBKApACyriT2AZyF18t+DBPefJLWspMGO69ZbKaoPjAqpAMj8+IPjnbchIvrbmAC5WgDivx3PnEOfT4vyzjEAvhYA1gDYXgCoov/UceGS/6PbezSEg5GevBa/O0GQqRu09tF/MNxpoUhCe06AnQFAThRqgMROf5L3BYA7tE0VAFaAzP/Opn4AEvpvn3j7948nl8xgquSKhIoEsPcIXQXrvTyc6/YhEeBGAKxdICY6ECfgvN+XIeAWAFsCAP1PHTedpVOhaTrYpO+7NxLJuFdV2sDXFwDo8TdKTY/8bOomsGLNfn5ngOj6LgkBGPZEQAFgQQ0WAAAABwB0H9Xbasb/6z3bHz+sTpp4c+XV5Qe+IkgA0GskXVVP94yqShkioJ81X08nJ0hA6gEnANzPr/cBUAAIeWo+BypdAED/bZYxyf3c84sEGH2vpFJAAPyvogGgE5ME+fCT0uj/g6kk914vCOcBXUx8uPzAaeCRKkDZCl7SPowAzT4AEO0HAGTyn2Q82n/V9PsDq8N9qhAAlPLhj2KHfhWX0L7rWrPmviERAbJHAFAIgMfmz7Xoh7IRFAE44gCA7qO+OEmHgih8+7p7iqu2jADe42Cy9KxMlGAACA9/RHqLZGGNt+C+GQsB0BcgRwD8igDsCwALOtAiYP/V4wgQ/e+/tDr5T7J9evs/E4A1wJk7pfnLfkppC3sJS/5LpiXjOQEVBcgkAPyRYmN2BYAFneBanQDALwZA33956hgApJam7RkAIqBjqbvzCp+20Eo6yYdJ874PuG9JgYDKxzkKAfAL+/8xN6o5FQBm1Lz+hYGAGKWUAOh7dDWOAN4l9U84b8cN17Z7zATYO8UBmM76uGaH/anxXAhAFxcpFP2EcTAYHYh5MQWAq6NgagmnEkAAoP9fKEw7BvHRz13/2GUg2tz2TZnNq3LW6Tr7f7vwa6Z57zkA0qRbplIBIAAwOe5QABjrkFuCU5qaJwAwzkOHAsA1DmdzvqeZYOtmRKZzGaXu9f+G+S6LBgHpfyQAOgiEokCgGBv2/VQAmI0EAAAwL+dn2APu4x6PNQTAijrwnwOwLquW3CctD/tz3pNoFgD+o3AO4M/n8+swNJmAXQGA6cQDIXfDAN+uMxaAh7jH164CQOqRgHAI71aFn16xX2b7F913s0L/dZe2qfvWm+rt7fn57e3t/Tw0MTeuKQBk5fq/++v97fmPiy7fL2msv5QAejffpUlAG+XHan0LwLTO3ykp7p7zZ/dX7ScAtMfzyc47I99Az+g/IPC/HRGQpwEFgCZGwm1f398u3oPeoiARsO16IIBtDyf/8y/p+N3frdbM2C+57nTfZ9F9Id5aXb2x/5Bn+vX7+/uuocioAgDplPz/39t7KACMgOcgVdFrYrRF2I7kf1PES8X9v9t+bjspPvlSCPUMQopR9N+ARe0dtSUCTgWAoC0lgm9fw3cIv2P4HWQE4AdIKvYMpJVhS6IT+Bn5CTD4u42qxPq0f+HBtyDW+/t8LfqbR5jfs173YSa4LwBMMkHex3oLJKBoXHjmgg+icn4s6yRwV088iRjpQFJk1//P3hmwyoqCYZi7ACwXiFVRxEGQSM4UsP//563qm8eyrbF1ljngwwVu53SY8n3mK2fUvh/qmATIyAf7/A6B47gOwW8Q/QSekQnryJMuQGBG/mR8rkzfpIrgQR04a/FiM1tMpOz1/8ZeDfhzBYVrcx4AP6OxBNClC+AhAh3A1EJHoCh48vYGL+RT/JHfupk0+CN7eYTumc6w1k4yfhzQBYhILApK0Dyv8ARfoEznnLgnBMiMuCJd4METTNdYxyiEP8MxCiBNF8CxSMwIhgBCKBXbqYrnjq+Cv674iv+OeG6ZavDBj1o/Hg+thc0FGLoADuPzzwVQWj8COopgp7s8GzJVYj1C6UeG1tsKMHcBHHMUgHG2FSBHa8hQeYVoyquhC6V0fgqlAJITB5W8C5AmBJ4LkKEdSgmHjVQE31gCGxECmRexNxegCwA0VADKIwI2MRVUxwxsQgQU0DmvCzBNlBEHZgh1AdJTAV8WQJcApbUqEAXI8gJ1gT6gC3BLAFIlgD5EnSLqeYcAKghAGCOH08R7BZiiALqlAOI276gAEIB1AVbMJwsgKvIHpwc+BgFYF6AQgDkB7AcKUG/A6XGHToDlQYD+UXBkWSvAMOIeQFUKAFoLAFoKoIIAYxcgZ6HoBr5JAPEmAbS+LcDAgwCkCxCgGAs+yHgJELcEULp1/qDN+z8XQEKAPh4gQlYBaL0A7ev/2wWYIACVrAsQYOtNYCaA/gEC1CqQBCCxAMi5CxDgazeQ+PzruwHnAqj2AgB9UwC7zhAzXYCAgQChH3ghAGhfASoNAHX5QwDKWRCALl2ArBvgBZCoAEo7muSvxP9twMWXmKkPgFuALkC+PiQf45CgKwUavf/bGwCODldhnBNF/rTPDEqY70nB0np2X7Bv21a/XgBEK+oEKEiHMlJuIIAkfW5ggkoJAcxA5JgkOGrfBuW/vQJKafwPFDv5M+SDMWZAH1CaLkBiTgIMxpGm0a8tuUvgJHPsKt6EqkDrBy5t/rRAXCUCj5DtAiSoxLoAEeNZFuOIDRZ8SFfTgPgUssB94ribwVksJjGAIIDsC0SUPUG2NeCY2ISceYiDOiQYPSLDihz7Emk/sWUUY0AGfNAO5uCO86POBcA6UX2JmB0zDEBbmvugnbewCCGMJBg2VtgOnhgywivcPzCOO8DhVxfgPxgwFJR7mLYMB5jd5il5/NT86gIcDw1kbGfAcbwfyWHoxdufStnXCj7ErOMCeFZsQavgTfNddwbs3E2bWf794dH/xsI3nQHz9zzPu+b9WfzD3hn2Jq47XVw3MEOMAbgF5AcJkW4jsQrcJ/D9P92/zpRJY8ax04Z3PupqW1ZiV3t+2MeTsV1VVf2pW03+0/pv3/PxT/cGVtsWgNqeDHW/3z5V17WlQSBgyKTwyAZjjfdPL1RWtdXtdrt/6tBI1+z//p3tTwDI2nMMeD+4upNuDyYIC5Y/EDqvP37sGe+9iaN66P9JN9Kd/RZUEQAxFwUkAN7feClw1wePNP/J8e+fjv57UmNTPVTkrvNWfzr63DT+5++fQ1h3DgDh538JgIudAxqtbvoQVPHHp7+k5pvNSXfEV8x4X5wxWPyNrENQ+sYBIAEQIbsUJADqWADCOnYcoV+97/4nUv9FAFA/6n8xPWAJABsDqbxaHcI6xwLAdut+xQPAZIXUnhP/ngAIq2orgvfQ51QfrnE+0dHNBx2hYQAUhz41f+ed/I/cCJIAeKeCYBMCUFsJ6Y9/1PEAhMUIBLlilb3+W+HNAhDdA5YAuLzxEFBjk8w8NukBH9WFHqTgzMK6tm6z2n+z/R1rBqBKAERfH0oA0H3OKN7qj6RFIKVzWB8EQPknJFpnTK98b5F70ziTYCPAgDbwBMC27Q04kOsOAKqVUbtsnT3kOzXy72aCCFH6+ltOnqMhs1bND1OlDDvPwm8A4J0HgLd/EgADHwzfAa3hqNl/JuCBwZEACGhuzDJKxpilWS6PWUiWhnW2aGmEJwCwwem22g9qAksAXP6P54CbBUBZAFz/WadYAMIImFa7qHddZztQrVwA6Lv6sQb8qBIAcXprQ0DjtoEOAKqjIovResn2RzCwNIu4d81OSgSACACrQzMADOkCTAD8yyGgQlDKGIV+AM7rKKvK+DnAapbFEXDuAQCbV+6rPUeABMDwEGD9N6YHADPPYjQQgEkWpbnpAQCaV258WeA2ARCp928hwEAAADWNBGAZKWM1zaI0UR11AWhewJobwVYJgMEhYF8bsEMA9AAwi5qsC2OW0TLLeVwEWCiRgMcMoAAO1fAIkADgELCvoAFAeQHgQkAorQ0DICZY5Ovs2AeAsWvV2AiQAAiEAD8Ax0gAlvEyZfQiwA8ANAC0i8BtAmBoCNg2AEAfAMaoUxQAxyEDAAMQXFt4AdBaWQCg4gxYJQAGlIJ4CKgpBYJYBzL2q4wCYGcG+G+KmBmAFwHiAKCN/cNwFSAB4A8BloAaLABLJQNglIkrBAwE4BS7CPCuAjRabNWdB4AhESABsP8cAgiASoMiANABgBWV2BeDpoBjFqVZDwBgjAJT78NVgARAOAQsTQ8AkyivBgGwy6K068mAygIA7SKwSgD8KASsbg0AS2AAlKtF1Ght4u2PBuDUUwcyxjwiwL8cARIAQysBHAJ6AIhyazoIgEUWpTIUAbgOzI+CEwBDzw2rUFEIkACgdeD4AEziHwX5I4AB1UaAfQJgkKrvIUB1Q4ALQBH32MaMDsBUjADYyP7DFFYMwHsC4CdNIRQClPUOET0jQDk6AMt53CIAvAmAIsDd+s9VgATAEL21IYAA8IUAo8w8riPEjAtAnu1A/PzzDGBu+33oTMAEQKAUxAAofwqcRM3XQ0aAdRQAJ+UFQFEEYAD2CYDht0k+UqC2AHAIEACYjd0RUsYvAuQJQFP5unr4748ACYBwCLgbteQQIK8D1+MCUET0BHcWAeB2g1EEaA+F+icB8OMQsLoRAP5KwCnLs6AKE98Wegr7n/MiQAaAqwA/3BOWAPj3ww0BniEgchlwGgDAMeJJ4Dqb+dsB3SpAlQAYrH0bAq69IcCo89gA7AbuCYBWbQT4XgW4JAAG6/2D54C7YQBIP1kHHqMAMCauEpxbpEQAOAKYX0WABMCF7xNd3cg7HwBxPby7GAAMAxBBQAm+AQCWFoC2CrBNAPxAb/w4oO5PgUbNIpYBC1tPjgRg0u88rQLWZy8AygJAEeDHV4MkALZtCEAnBcIP1oGL+CkgPKLwIkAEAI0FQLdVgEsC4JchQHlCAK8Dw5qNAgCvAvsWAWis7pGPghMAgTulqRJg3UNfLaiI6ggxsRHAzGMAWHgyIEcAbgjfJwB+FwJW7fMg/PEG0akxJtL/wNvlBMAR2H5/BPjF5UAJgC1Xg2sIhIB5FACxA0Cg0ZwiYFaAJwGgsdIxe8ISAPHPgwwDIBAwGachIAYArgSeZQC4ChD/KDgBENEabIcA4wVgka3zPAxALwKGR4Ai5lHAXPUCoG4MQJUA+JkubVPITTVDgG8KgIj9getz4JQYwzr1ef8FAG0KAfbf6QVQUFv/w91gCYC4phDTAACeZQCcsjV5k/sBKIMAEAShZ0E5hYCFGwD5ZBhqCG/rwJcEwA9VMQAVGDcEgIIWgJIB8CNQGqs++x8A7ML+8yIAPDNAdBUgARAIAVsKAcYJAer7MADn9cP4vB+AwBgQAID4ynMLQNEHAKiaAagSAGO0BjMACK0YADXnydkLwEkGgBNgC8DCk/x4+P8EYF0C+y88CYJqFVsFSAAEDo2l1mC3FuhMAxOu0PTs4+oDwHwDYOYf+4kxWgR4MqBZGt4W/rsIkADYf7RHxXAtEOG7uC80p+HZD8BRmf4UwJpEADAh/PoiwD62CpAACISAPTeFKA8AsMvWnuGftWMAQghMRfdzi9hD2QKshAEAl3I3WAJg3BDA4nVgno0FgFhYdgCwiwARALWkhnCOAAmAUVqDa94gJo0BUDxGAD8DC2VIgSqAMussSEBWeCNAuwjc/rYbLAGw7e4SpxAgjAFwDgMwIwB6ECD5ny3mLO4Hc/znOjADsE0AjLNJuDoo6xzIQwBc51/+9B3oY1qJ5pNUSQCIMYAXAVeQBwB8NIRvR3gQkAC4uLvElQMArwanD2uyfCgAxgGg6CkAfVsEPFeB+GggrPhBwCUBMNb+ID4m4BkBWgeSejtCWN0HgB0AnIMHucLoLgJE/0eOAAmAbdsaDHxipLQQ2AUBmBuXACPKPXo0ZwBaZSfoCp0IwA3hCYDRmkIQlD8EqGOW84c0EgAjS+gx5s8+A1C4/jMAo1YBEgDvTyFAI8kBoOBB2gfA2qgfA5A7CKzP8gDQRAAFTjdYAmDEphCliQB3GVDyKO0F4MwA8LwvybYX8QefvlwAsil4AFAWgJFOCE8AOOfF0bHRAgBAfaE5S+4MKZWJkZo9z/5uBJj0zgAjRoAEwP7DuToAPXPAtGMSWzgcgE6HqeM9LwJQHgDQGOVEgATAaM+DDso6CFoLAADMuk6x/60KZaI09Yc/XgSgOADQHQHo7AlLAIxZCjI2BEgE7FyzOp0c3BAQhECZtVP2FQAoXP85AtAlIdwQngAY9agYDgHPORBOT0Y9NwR8yoSkzkRNn9ZneQDQxgJwG/N40ATAlkPAoxSkxWpg4XrGI/hXt5gFIEQAnzuZ90GQzWX/6ZogagjnbeEJgDFKQZQCtaIUKBJwFozK2mGcz3X0Om+llFGFf/bnRYAMAEUAXY3ZEJ4AuLj3B4EMgJr7DSMtwD8AfP3J1x1EuSx5EcD+txGAG8ITAOOGgAYAJQMA08wPQPM1CwFgpcIArLOjDABdFHdjAKoEwJilILpKmgCQCJhJAHCQJwCspMH/63VldQwDUKBjfycCrEatAycA9t9CAJeCngnAXR8ANHML/pPxJPp9xwB4VaKUANoIsOdHwQmAMW8S5hCA38ROnLLAzD1tN5Ox/YIWQQDmV5QGALcKsE0AjN4abC30AVDm4wAwCwLQLgKwC0AnAnxUCYAR9wdxCFAUAloBMYDnEADzM6gOAUoEYBIEYCENABwBxj4eNAGwb6+SRgoBEgBwnQcAWJ/dW2dFeVcTrCOKAwAoBSNHgASAuz9IKcUAsIA0DYV3AiCkeRCAAtl+dwaA8feEJQAub7xH9K5ANaUgLRAwywIAlBEAwDkPAbAu0bEfNQEAAM628ATA6E0hFAKcGADWksUIAACcszy8CJAAQAJg3HvCEgBOCAARAGLAW8Hh+k0MAGUQgCm60gQAAOgXnAyTAHjno2JWB2VNxGcCALEIFQJOMQAUQQAWov8aLADO4XAJgPGfBzEAGh0FCwFHCNoPEKonbfKj4D9FAIQxD4dLALDevlUC0BolAnCe55vNbwAAq2NwBDh5AABArF/REJ4A2PLzoArRuqglAmCa9/lvGwL6CAAlPVJo35F/LiX/D2gBOLxkT1gC4J0BeD8ggAcAnOUbHwJ8qofgOynimdKm+ZpfHf9JAIAwekN4AoBDAAGwuqMlAEUCjvlmQyblEgjZDDoEwEPfv8fnasLmU/R782sqzQCHBgBsqwCrBMCYeuNa4A0IAImA0xcAGz8A7LdXk8wx31E+c+0nABQg6uo1vQAJgG2bAtECAOIIULJfhIGrCYSF/CigwUgA4CgCgACIr7onLAFQtaUgjQBAALgMnNetYxIAUwjrOpftZ+Unyf8DAiK+KgIkADgE7L9CgAjAde549lTDhZDwuu5M/QIAZdd/jgCo8SUPAhIAXAmgEMApkAFgTVzD3P0cGATgvGb/Zc2vrv8MgHBJSAJg9EpAjf45YCfZNgyAUs5/rHwqfP6/ZoDxt4UnAMQQgAyAQ8BRBoBVhgEocpYMwEJrtr8DgMbbqrIAvHEESAC8pCmEADgIBBRsmkhBFgSgWUp+lXw8ABy1Zv8ZAA3YiQDvCYDXPQ64oUYGoIvAeeNTYyv380tC0pE++n6STlqT/azDFwAHKQIkAMZvCkGNCHg4tAi0y4CNV7yt3yeeRfp11vrJ/wNiIAIkAEa8PoYM1wwAE6BxuukRd3MKQvDmSEdX7YoA0NjuCdsnAF7xPIh7AmgQJv9ZqFHr2aZP+Q6Bha73pEUAgKnkv24AeGU3WALg8i0EfAHgEoCodyEAsB3vgX7ALgCzAAALwX8LgKYIwCfDJABeuEeU3HYBsCPAqR+ABVoB9mgaAODo+v8AAF+7LTwBsGcAKuu8BYARYBX9AMwwJK4m+1RIANgBAHlX8EeVAHhRCOCeAEuAFgg4b3oVAcAmoLPrP/8rXvsoOAFwaTcJ1+j857PkdSBrgiExQR79vXoAwNvrFoEJAN4jyl0h/J/vIDDtj/DXEADl/9g7A9ZWfSiO/svgD9AR1DSgUOhtB5P42uj3/3QvNzH9WcVIx5POkjMGMGADzsk1CazG5Nd19jHnv9M+gKK4yBTAKgh/EFSMK6CaFrBwDqwXAzhF9Fuyw1g/4/2v+6bIFAA+LMgiTOX2AKBXcsxqJ2v2Fifuf+4YUfdkx6l+PgO0FPyv9wRIAejyXoAQut0/JuClnNiV8/WzAI4R/8wJ8uG/M8ISLgF0CmAtCuwDLbrtYCLwBVmWscbsOxqANXuM2Gf+VCP7+6o1xPq9/zX/JzAFQCUKcJhpA3AFMMG/9hH7HMBhTr3nXI3sd0YLJtwCr3AJkAIA8oKHgIPINvCwKM81f01AAPsBrP2Rz6wO9kcBnC3150D+/9Y+ETn98C93KYAVyVGAEgHtI/AVHOpzoJ6QnTiAGB/9BnKs3lMfe/tV1bVGk3Cogf9ilwJY/w0yuRwlQGRsBP4YcPcFcRZs4mPwAJlqB34P2HXGEIlAr9/7b1IA69LkZYEEEADZb54EHR/kx/ZQwbFa4DyH31J+u4XPDP3L1f2nAIAsQwKKEUO4An27XtmXH+OjIXBYDGDcDubB9XqTmv8GM1r9rL+85Ov5TwEAXYQE0AAghjPwHTxwXg5gqD2DeY1lDxT08/Iv9e4d+O/3F9Co8hISeNgMAPIIGwKXcO2dZp/7KNV3ZvHWLTcrXlCPGAL90usvS9m8h/8NBMAJhCnQjwFGTCGCPm25GdMy3ZSWMcb2oi0EYH4qH/qn0z8FsP6DAA1I1SPmoScQc6iAvM/+F6z+FABDEg0sRYAEYj+NoIB0wH6uWX8K4BWQKkoMAocC4t+ghnj3r7afAgCNzvsIcgcqGPJD6UAG4L4spID9FMDraEiFCPA8eL4DBabq88BdPpb+ewWAAjYWgZa9GgbTwKGeRt7x2pngPlcE+e/mHwFstAKeBZgGHgkWhYPcAfGsXmq4TwH8ThqbgfIZIAQgwcR2kP5o/nLh3yKVgPsUwEY6kHmBEgDbzT2QDUrgzGPVpwA2GQJpTgFLOkIIRCqlBVED8ymA7dNY/KWwcoy2Bdorf3/p8QCY3d926YAGAAAAQVj/1tZw41Tgqv4PAxAAAgAAAvwHAAABoCgAAvwHAIBuABDgPwAAhAOAAP8BAEA1AAT4DwAABPgPAAAAAEBA6z8AABDgPwAAEOA/AAAQ4D8AABQE+A8AAAT4DwAABPhPgP8AAECA/wT4DwAABPhPgP8ABAAQ4D8B/gMAAAH+E+A/Af4T4D8AABDgf0CA/wT4T4D/BPhPgP8E+E+A/wT4T4D/BPhPgP8I2E+A/wT4T4D/BPiPgP0E+I+A/QT4j4D9twL8R8B+AvxHwH4E7EfAfgTsR8B+BOxnwH0E7GfAfQbcZ8B9CMyHwHwMrOfA+QHPKNA20bpbKAAAAABJRU5ErkJggg==';
const ICON_PNG = Uint8Array.from(atob(ICON_B64), (c) => c.charCodeAt(0));
// la même sans transparence, car Android arrondit lui-même : seuls l'opacité des coins et son contrôle changent
const ICON_FULL = ICON_PNG.slice(); ICON_FULL.set([255, 109, 228, 55, 235], 200);
// le pot seul, sans fond, pour le menu : la deuxième couleur devient transparente aussi
const LOGO = new Uint8Array(ICON_PNG.length + 1); LOGO.set(ICON_PNG.subarray(0, 192)); LOGO.set([0, 0, 0, 2, 116, 82, 78, 83, 0, 0, 118, 147, 205, 56], 192); LOGO.set(ICON_PNG.subarray(205), 206);
const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,${ICON_B64}"/></svg>`;
const MANIFEST = JSON.stringify({ name: 'Popcorn Ciné', short_name: 'Popcorn Ciné', lang: 'fr', start_url: '/', scope: '/', display: 'standalone', background_color: '#08080a', theme_color: '#08080a', icons: [{ src: '/icon.png?v=2', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icon-plein.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }, { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] });
const STATIC = {
  '/': [html, 'text/html; charset=utf-8'], '/app.css': [css, 'text/css; charset=utf-8'], '/app.js': [app, 'text/javascript; charset=utf-8'], '/ia-app.js': [iaApp, 'text/javascript; charset=utf-8'], '/images-app.js': [imagesApp, 'text/javascript; charset=utf-8'],
  '/people-app.js': [peopleApp, 'text/javascript; charset=utf-8'], '/phone-app.js': [phoneApp, 'text/javascript; charset=utf-8'], '/carte-app.js': [carteApp, 'text/javascript; charset=utf-8'], '/bilan-app.js': [bilanApp, 'text/javascript; charset=utf-8'], '/calendrier-app.js': [calendrierApp, 'text/javascript; charset=utf-8'], '/tri-app.js': [triApp, 'text/javascript; charset=utf-8'], '/seance-app.js': [seanceApp, 'text/javascript; charset=utf-8'], '/duo-app.js': [duoApp, 'text/javascript; charset=utf-8'], '/ensemble-app.js': [ensembleApp, 'text/javascript; charset=utf-8'],
  '/icon.svg': [ICON, 'image/svg+xml'], '/icon.png': [ICON_PNG, 'image/png'], '/icon-plein.png': [ICON_FULL, 'image/png'], '/logo.png': [LOGO, 'image/png'], '/manifest.webmanifest': [MANIFEST, 'application/manifest+json'],
};
const SECURITY = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' ; font-src 'self'; img-src 'self' data: https://image.tmdb.org https://i.ytimg.com https://api.openverse.org https://static.tvmaze.com https://upload.wikimedia.org; connect-src 'self' https://api.openverse.org https://api.tvmaze.com https://commons.wikimedia.org https://image.tmdb.org; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'cache-control': 'no-cache',
};
const TMDB_PATHS = /^(search\/(tv|movie|person)|find\/(tt)?\d+|trending\/(tv|movie|person)\/week|(tv|movie|person|collection)\/\d+|tv\/\d+\/season\/\d+|tv\/(top_rated|on_the_air|popular)|movie\/(top_rated|now_playing|upcoming|popular)|person\/popular|discover\/(tv|movie)|genre\/(tv|movie)\/list|watch\/providers\/(tv|movie))$/;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'no-store' } });
// Home Assistant (ingress) a déjà identifié la personne ; server.mjs n'accepte ces en-têtes que de lui.
const whoIs = (request) => { const id = request.headers.get('x-remote-user-id') || ''; return /^[\w-]{8,64}$/.test(id) ? id : null; };
// Un autre site ne peut pas envoyer du JSON ici sans une autorisation que nous ne donnons jamais.
const sameSite = (r) => /^application\/json\b/i.test(r.headers.get('content-type') || '') && ['same-origin', null].includes(r.headers.get('sec-fetch-site'));

function tmdb(path, params, key) {
  const url = new URL('https://api.themoviedb.org/3/' + path);
  for (const [k, v] of params) if (k !== 'api_key') url.searchParams.set(k, v);
  if (!url.searchParams.has('language')) url.searchParams.set('language', 'fr-FR');
  const headers = { accept: 'application/json' };
  if (key.length === 32) url.searchParams.set('api_key', key); else headers.authorization = 'Bearer ' + key;
  return fetch(url, { headers, cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 21600, '400-599': 0 } } });
}
const apiKey = (env) => env.DB.prepare("SELECT value FROM settings WHERE user='*' AND key='tmdb'").first('value');

// Accès au catalogue pour le serveur lui-même : null si le titre n'existe pas.
const catalogue = (env) => { let key; return async (path, params) => { key ||= await apiKey(env); if (!key) throw new Error('Clé TMDB absente'); const r = await tmdb(path, Object.entries(params), key); if (r.status === 404) return null; if (!r.ok) throw new Error('TMDB ' + r.status); return r.json(); }; };

const TITLE = /^[sf]\d{1,9}$/, UID = /^[\w-]{4,40}$/, RATE = /^[sf]\d{1,9}(\/\d{1,4}){0,2}$/;
const need = (ok) => { if (!ok) throw new RangeError('Opération refusée'); };
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v);
const isNum = (v) => Number.isInteger(v) && v >= 0 && v < 1e5;

function statement(DB, user, op) {
  const [name, a, b, c, d] = op, run = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
  switch (name) {
    case 'track': need(TITLE.test(a) && ['on', 'paused', 'off'].includes(b) && isDate(d));
      return run('INSERT INTO tracks (user,id,st,fav,added) VALUES (?1,?2,?3,?4,?5) ON CONFLICT (user,id) DO UPDATE SET st=?3, fav=?4, added=?5', a, b, c ? 1 : 0, d);
    case 'meta': need(TITLE.test(a) && b && typeof b === 'object' && Number.isInteger(c));
      return run('UPDATE tracks SET meta=?3, meta_at=?4 WHERE user=?1 AND id=?2', a, JSON.stringify(b), c);
    case 'watch': need(Array.isArray(a) && a.length < 2e4 && a.every((r) => UID.test(r[0]) && TITLE.test(r[1]) && isNum(r[2]) && isNum(r[3]) && isDate(r[4])));
      return run("INSERT OR REPLACE INTO watches (user,uid,title,s,e,at) SELECT ?1, value->>0, value->>1, value->>2, value->>3, value->>4 FROM json_each(?2)", JSON.stringify(a));
    case 'unwatch': need(Array.isArray(a) && a.length < 2e4 && a.every((u) => UID.test(u)));
      return run('DELETE FROM watches WHERE user=?1 AND uid IN (SELECT value FROM json_each(?2))', JSON.stringify(a));
    case 'rate': need(RATE.test(a) && Number.isInteger(b) && b >= 0 && b <= 10);
      return b ? run('INSERT OR REPLACE INTO ratings (user,key,score) VALUES (?1,?2,?3)', a, b) : run('DELETE FROM ratings WHERE user=?1 AND key=?2', a);
    case 'list': need(UID.test(a) && typeof b === 'string' && b.length < 200 && Array.isArray(c) && c.length < 5e3);
      return run('INSERT OR REPLACE INTO lists (user,id,name,items) VALUES (?1,?2,?3,?4)', a, b, JSON.stringify(c));
    case 'unlist': need(UID.test(a)); return run('DELETE FROM lists WHERE user=?1 AND id=?2', a);
    case 'skip': need(Array.isArray(a) && a.length < 2e4 && a.every((x) => TITLE.test(x))); // titres passés dans la sélection de Découvrir
      return b ? run('INSERT OR IGNORE INTO skips (user,id) SELECT ?1, value FROM json_each(?2)', JSON.stringify(a)) : run('DELETE FROM skips WHERE user=?1 AND id IN (SELECT value FROM json_each(?2))', JSON.stringify(a));
    case 'star': need(/^p\d{1,9}$/.test(a) && typeof b === 'string' && b && b.length <= 200 && typeof c === 'string' && /^(\/[\w-]{1,80}\.\w{3,4})?$/.test(c) && isDate(d)); // acteur ou réalisateur suivi
      return run('INSERT OR REPLACE INTO stars (user,id,name,pic,added) VALUES (?1,?2,?3,?4,?5)', a, b, c, d);
    case 'unstar': need(/^p\d{1,9}$/.test(a)); return run('DELETE FROM stars WHERE user=?1 AND id=?2', a);
    case 'read': need(Array.isArray(a) && a.length <= 500 && a.every((x) => typeof x === 'string' && /^[sf]\d{1,9}\.\d{4}-\d\d-\d\d-?$/.test(x))); // notifications lues : titre, date, tiret si elle annonçait une sortie à venir
      return b ? run('INSERT OR IGNORE INTO reads (user,id) SELECT ?1, value FROM json_each(?2)', JSON.stringify(a)) : run('DELETE FROM reads WHERE user=?1 AND id IN (SELECT value FROM json_each(?2))', JSON.stringify(a));
    case 'name': need(typeof a === 'string' && a.length < 60); return run("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'name',?2)", a);
    case 'bday': need(a === '' || typeof a === 'string' && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(a)); // anniversaire : mois et jour, jamais montré au cercle
      return a ? run("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'bday',?2)", a) : run("DELETE FROM settings WHERE user=?1 AND key='bday'");
    default: need(false);
  }
}

const tools = (env, user) => toolbox({ env, user, statement, tmdb, apiKey });

async function api(request, env, url, user) {
  const { pathname: path } = url, DB = env.DB, owner = true; // chaque compte de la maison est chez lui
  if (request.method === 'GET' && path === '/api/state') {
    const q = (sql, ...v) => DB.prepare(sql).bind(user, ...v);
    const [mark, key] = (await DB.batch([q("SELECT value FROM settings WHERE user=?1 AND key='rev'"), DB.prepare("SELECT 1 AS ok FROM settings WHERE user='*' AND key='tmdb'")])).map((x) => x.results);
    const rev = mark[0]?.value || '', hasKey = !!key.length, who = { ...await me(DB, user), guest: !owner };
    if (rev && rev === url.searchParams.get('rev')) return json({ same: true, hasKey, ...who });
    // SQLite écrit lui-même le JSON : avec des milliers d'épisodes, le relire ici dépasserait le temps de calcul gratuit.
    const [t, w, r, l, n, pics, sk, stars, read] = (await DB.batch([
      q('SELECT json_array(id,st,fav,added,meta_at) AS j, CASE WHEN meta_at>?2 THEN meta END AS meta FROM tracks WHERE user=?1', Number(url.searchParams.get('since')) || 0),
      q('SELECT json_group_array(json_array(uid,title,s,e,at)) AS j FROM watches WHERE user=?1 GROUP BY title'), q('SELECT key,score FROM ratings WHERE user=?1'),
      q('SELECT id,name,items FROM lists WHERE user=?1'), q("SELECT key,value FROM settings WHERE user=?1 AND key IN ('name','bday')"),
      q("SELECT substr(key,6) AS k, value AS v FROM settings WHERE user=?1 AND key LIKE 'picv:%'"), q('SELECT id FROM skips WHERE user=?1'), q('SELECT id,name,pic,added FROM stars WHERE user=?1'),
      q("SELECT id FROM reads WHERE user=?1 AND substr(id,instr(id,'.')+1,10)>date('now','-60 days')"),
    ])).map((x) => x.results);
    const rest = JSON.stringify({ rev, hasKey, ...who, ratings: r, lists: l, name: n.find((x) => x.key === 'name')?.value || '', bday: n.find((x) => x.key === 'bday')?.value || '', skips: sk.map((x) => x.id), stars, read: read.map((x) => x.id), pics: Object.fromEntries(pics.map((x) => [x.k, x.v])) });
    return new Response(`{"tracks":[${t.map((x) => `[${x.j},${x.meta || 'null'}]`).join(',')}],"watches":[${w.map((x) => x.j.slice(1, -1)).join(',')}],${rest.slice(1)}`, { headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
  if (request.method === 'GET' && path === '/api/copies') return json(await copiesList(DB, user));
  if (request.method === 'GET' && /^\/api\/copies\/\d{4}-\d\d-\d\d$/.test(path)) { const v = await copyOf(DB, user, path.slice(12)); return v ? new Response(v, { headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'no-store' } }) : json({ error: 'Cette copie n’existe plus' }, 404); }
  if (request.method === 'GET' && path === '/api/sync') return json({ ...await syncApi(null, env, user, catalogue(env)), port: await env.publicPort() });
  if (request.method === 'GET' && path === '/api/access') return json({ ...await access(DB, user), port: await env.publicPort() });
  if (request.method === 'GET' && path === '/api/offers') return json(await offersApi(DB, user));
  if (request.method === 'GET' && path === '/api/pair') return json(await env.pair.status(user));
  if (request.method === 'GET' && /^\/api\/seance(\/[a-z]+)?$/.test(path)) { try { const v = await seance(env).get(user, path.slice(11), url.searchParams); return v ? json(v) : json({ error: 'Introuvable' }, 404); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
  if (request.method === 'GET' && path === '/api/carte') return json(await env.cards.status(user));
  if (request.method === 'GET' && path === '/api/phone') { try { return json(await env.phone.status(user)); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
  const cercle = (body) => farApi({ DB, user, pair: env.pair, headers: SECURITY, tell: (to, m) => env.phone.tell(to, m) }, path.slice(5), Number(url.searchParams.get('n')), body);
  if (request.method === 'GET' && /^\/api\/(people|duo)(\/|$)/.test(path)) { const v = await cercle(); return v instanceof Response ? v : v ? json(v) : json({ error: path.startsWith('/api/duo') ? 'Cette soirée est terminée' : 'Cette personne n’est plus dans le cercle' }, 404); }
  if (request.method === 'GET' && path === '/api/image') {
    if (!['same-origin', null].includes(request.headers.get('sec-fetch-site'))) return json({ error: 'Origine refusée' }, 403);
    try { return await relay(url.searchParams.get('u') || '', url.hostname, SECURITY, env.fetchPublic); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; }
  }
  if (request.method === 'GET' && path.startsWith('/api/pic/')) return (await picture(DB, user, path.slice(9), SECURITY)) || json({ error: 'Aucune image' }, 404);
  if (request.method === 'GET' && path.startsWith('/api/tmdb/')) {
    const p = path.slice(10);
    if (!TMDB_PATHS.test(p)) return json({ error: 'Adresse inconnue' }, 404);
    const key = await apiKey(env);
    if (!key) return json({ error: 'Clé TMDB absente' }, 409);
    const r = await tmdb(p, url.searchParams, key);
    if (!r.ok) return json({ error: r.status === 401 ? 'Clé TMDB refusée' : 'TMDB ne répond pas' }, r.status === 404 ? 404 : 502);
    return new Response(r.body, { headers: { ...SECURITY, 'content-type': 'application/json', 'cache-control': 'private, max-age=3600' } });
  }
  if (request.method === 'POST') {
    if (!sameSite(request)) return json({ error: 'Origine refusée' }, 403);
    const body = await request.json().catch(() => null);
    if (path === '/api/sync') { const v = await syncApi(body || {}, env, user, catalogue(env)); return json(v.error ? v : { ...v, port: await env.publicPort() }, v.error ? 400 : 200); }
    if (path === '/api/access') return json({ ...await access(DB, user, body || {}), port: await env.publicPort() });
    if (path === '/api/pair') { try { return json(await env.pair.change(user, body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/seance') { try { return json(await seance(env).post(user, body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/carte') { try { return json(await env.cards.change(user, body || {})); } catch (e) { console.error('carte', e.message); return json({ error: 'Home Assistant ne répond pas' }, 400); } }
    if (path === '/api/phone') { try { return json(await env.phone.change(user, body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (['/api/people', '/api/duo', '/api/ensemble'].includes(path)) { try { return json(await cercle(body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/offers') { try { return json(await offersApi(DB, user, body || {})); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (path === '/api/pic') { try { return json(await setPicture(DB, user, body)); } catch (e) { if (e instanceof RangeError) return json({ error: e.message }, 400); throw e; } }
    if (!owner && ['/api/key', '/api/assistant'].includes(path)) return json({ error: 'Réservé au propriétaire de l’appli' }, 400);
    if (path === '/api/key') {
      const key = String(body?.key || '').trim();
      if (!/^[0-9a-f]{32}$/.test(key) && !/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return json({ error: 'Cette clé n’a pas la bonne forme.' }, 400);
      const r = await tmdb('genre/tv/list', [], key);
      if (!r.ok) return json({ error: r.status === 401 ? 'TMDB refuse cette clé.' : 'TMDB ne répond pas, réessaie dans un instant.' }, 400);
      await DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES ('*','tmdb',?1)").bind(key).run();
      return json({ ok: true });
    }
    if (path === '/api/assistant') { const r = await assistant(body, { env, user, call: tools(env, user) }); return json(r.body, r.status); }
    if (path === '/api/lang') { // les titres sont ensuite redemandés à TMDB dans la nouvelle langue
      if (!['fr', 'en'].includes(body?.lang)) return json({ error: 'Opération refusée' }, 400);
      const set = (k, v) => DB.prepare('INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,?2,?3)').bind(user, k, v);
      await DB.batch([set('lang', body.lang), DB.prepare('UPDATE tracks SET meta_at=0 WHERE user=?1').bind(user), set('rev', crypto.randomUUID())]);
      return json({ ok: true });
    }
    if (path === '/api/ops') {
      if (!Array.isArray(body) || !body.length || body.length > 100) return json({ error: 'Lot refusé' }, 400);
      // Un navigateur partagé : les modifications en attente d'un compte ne doivent pas partir dans un autre.
      const from = url.searchParams.get('u'); if (from && from !== (await me(DB, user)).me) return json({ error: 'Autre compte' }, 409);
      let list;
      try { list = body.map((op) => statement(DB, user, op)); } catch (e) { return json({ error: 'Opération refusée' }, 400); }
      const rev = crypto.randomUUID(), done = await DB.batch([DB.prepare("SELECT value FROM settings WHERE user=?1 AND key='rev'").bind(user), ...list, DB.prepare("INSERT OR REPLACE INTO settings (user,key,value) VALUES (?1,'rev',?2)").bind(user, rev)]);
      return json({ ok: true, prev: done[0].results[0]?.value || '', rev });
    }
  }
  return json({ error: 'Introuvable' }, 404);
}

// Notifications sur le téléphone, dans la langue de cette version.
export const phone = (env) => phoneApi(env, () => catalogue(env), () => seance(env));

// Un titre vient d'arriver sur le NAS de `user` : ceux à qui il l'a promis sont prévenus.
export const arrive = (env, user, l, tell) => ensembleApi(env.DB, user, { do: 'arrive', l }, tell);
// Partie facultative : demandes, téléchargements et télé (seance.js).
export const seance = (env) => seanceApi({ DB: env.DB, cache: env.seanceCache, core: env.core, ws: env.ws, catalogue: () => catalogue(env) });

// Relit où regarder les films des listes, dans le pays de cette version. Rend true s'il y avait à faire.
export const dispo = (env) => offersTick(env.DB, catalogue(env), 10);

// Page de l'appli, ouverte dans Home Assistant.
export async function page(request, env) {
  const url = new URL(request.url), user = whoIs(request);
  if (!user) return new Response('Accès refusé', { status: 403, headers: SECURITY });
  if (url.pathname.startsWith('/api/')) {
    try { return await api(request, env, url, user); } catch (e) { console.error('api', url.pathname, e.message); return json({ error: 'Erreur du serveur' }, 500); }
  }
  const file = STATIC[url.pathname];
  if (!file) return new Response('Introuvable', { status: 404, headers: SECURITY });
  // Chaque compte Home Assistant garde sa propre copie dans le navigateur.
  const body = url.pathname === '/' ? file[0].replace('data-u=""', `data-u="${Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user))).toString('hex').slice(0, 16)}"`) : file[0];
  return new Response(body, { headers: { ...SECURITY, 'content-type': file[1] } });
}

// Port du réseau local : lecteurs vidéo et IA, chacun avec un code secret dans l'adresse. Rien d'autre n'y répond.
export async function open(request, env) {
  const url = new URL(request.url), none = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
  try {
    if (url.pathname.startsWith('/hook/')) return await hook(request, env, url, catalogue(env));
    const token = /^\/mcp\/([0-9a-f]{48})$/.exec(url.pathname)?.[1], user = token && await env.DB.prepare("SELECT user FROM settings WHERE key='mcp' AND value=?1").bind(token).first('user');
    return user ? await mcp(request, tools(env, user)) : none();
  } catch (e) { console.error('réseau local', e.message); return new Response(null, { status: 500 }); }
}
